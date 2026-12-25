import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProductArt } from '../components/Art';
import { BackButton } from '../components/BackButton';
import { DateField } from '../components/DateField';
import { IconCamera, IconChevron, IconSpark, IconTrash } from '../components/Icons';
import { Layout } from '../components/Layout';
import { Sheet } from '../components/Sheet';
import { Switch } from '../components/Switch';
import { Field, QuantityStepper } from '../components/ui';
import { useToast } from '../components/Toast';
import { api } from '../api/client';
import { useCategories, useLocations, useMeta, useProducts, useStoreMany } from '../api/hooks';
import { useFeatures } from '../lib/features';
import { addDaysIso, formatMoney, formatQuantity, formatShortDate } from '../lib/format';
import { toUpload } from '../lib/photo-codes';
import { sortPhotos } from '../lib/sort-photos';
// Dieselbe Tabelle wie im Server.
// @ts-expect-error JavaScript ohne Typangaben
import { estimateDate, usualCategory, usualPlace, usuallyStored } from '../../../server/src/lib/shelf-life.js';
import type { IntakeItem, Product, ShelfDays, StorageLocation } from '../types';

interface Row extends IntakeItem {
  key: string;
  category_id: number | null;
  location_id: number | null;
  /** Bewusst ohne Datum. */
  undated?: boolean;
  /** Kaufdatum laut Bon; ab dann zählt die geschätzte Haltbarkeit. */
  bought?: string | null;
  /** Alltagsware vom Bon: wird nicht eingelagert. */
  out?: boolean;
}

type Found = { items: IntakeItem[]; bought?: string | null; check?: { total: number; read: number } | null };

/** Fotos und Mailprogramm werfen die App am Handy gern aus dem Speicher. */
const DRAFT = 'mehrere-entwurf';
const USE_AI = 'mehrere-gemini';
const MAX_AI_PHOTOS = 8;
let counter = 0;

function readDraft(): Row[] {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const KINDS = { fridge: ['fridge'], freezer: ['freezer'], pantry: ['pantry', 'kitchen', 'cellar'] };

function placeFor(storage: IntakeItem['storage'], locations: StorageLocation[]): number | null {
  if (!storage) return null;
  for (const kind of KINDS[storage]) {
    const match = locations.find((row) => row.kind === kind);
    if (match) return match.id;
  }
  return null;
}

/** Erkennen, prüfen, gesammelt einlagern. Gebucht wird erst auf Knopfdruck. */
export function BulkIntakePage() {
  const features = useFeatures();
  const products = useProducts();
  const locations = useLocations();
  const categories = useCategories();
  const storeMany = useStoreMany();
  const toast = useToast();
  const navigate = useNavigate();

  const [rows, setRows] = useState<Row[]>(readDraft);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [withAi, setWithAi] = useState(() => localStorage.getItem(USE_AI) === '1');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [check, setCheck] = useState<{ good: boolean; text: string } | null>(null);

  /** Lesen dauert; bis dahin kann jemand schon Zeilen geändert haben. */
  const latest = useRef(rows);
  latest.current = rows;

  useEffect(() => {
    if (rows.length > 0) localStorage.setItem(DRAFT, JSON.stringify(rows));
    else localStorage.removeItem(DRAFT);
  }, [rows]);

  const ai = withAi && features.gemini;

  /** Abgelesen, eingetippt oder – wenn beides fehlt – geschätzt. */
  function dateOf(row: Row): { date: string | null; estimated: boolean } {
    if (row.best_before) return { date: row.best_before, estimated: false };
    if (row.undated || !row.location_id) return { date: null, estimated: false };
    const kind = locations.data?.find((entry) => entry.id === row.location_id)?.kind;
    const product = products.data?.find((entry) => entry.id === row.product_id);
    // Die eigene Angabe am Artikel weiß es besser, gilt aber nicht fürs Gefrierfach.
    if (product?.default_shelf_life_days && kind !== 'freezer') return { date: addDaysIso(product.default_shelf_life_days), estimated: true };
    if (!features.estimate_date) return { date: null, estimated: false };
    const date = estimateDate({ name: product?.name ?? row.name, category: product?.category_name ?? row.category, days: row.days }, kind, row.bought ?? undefined);
    return { date, estimated: date !== null };
  }

  /** Beim ersten Mal rät die App, danach gilt, was zuletzt gewählt wurde. */
  function staysOut(item: IntakeItem) {
    if (!features.stock_only) return false;
    return item.skip ?? !(item.product_id || item.storage === 'freezer' || usuallyStored(item.name, item.category));
  }

  function toRow(item: IntakeItem, bought: string | null = null, receipt = false): Row {
    const product = products.data?.find((row) => row.id === item.product_id);
    return {
      ...item,
      key: `${Date.now()}-${counter += 1}`,
      bought,
      out: receipt && staysOut(item),
      category_id: categories.data?.find((row) => row.name === item.category)?.id ?? usualCategory(item.name, categories.data ?? [])?.id ?? null,
      location_id: product?.default_location_id ?? placeFor(item.storage ?? usualPlace(item.name, item.category), locations.data ?? []),
    };
  }

  /** Hängt Gefundenes an. Ein schon erfasster Barcode kommt nicht doppelt, bekommt aber einen Namen. */
  function add({ items, bought = null }: Found, receipt = false): Row[] {
    const known = latest.current.map((row) => {
      const named = row.barcode && !row.name.trim() ? items.find((item) => item.barcode === row.barcode) : undefined;
      // Gezählt haben die Barcodes schon, das bleibt.
      return named ? { ...toRow(named), key: row.key, product_id: null, maybe_id: named.product_id ?? named.maybe_id ?? null, quantity: row.quantity, sure: false } : row;
    });
    const fresh = items.filter((item) => !item.barcode || !known.some((row) => row.barcode === item.barcode)).map((item) => toRow(item, bought, receipt));
    const next = [...known, ...fresh];
    latest.current = next;
    setRows(next);
    return next;
  }

  async function run(label: string, work: () => Promise<number>, nothing: string) {
    setBusy(label);
    setProblem(null);
    setCheck(null);
    try {
      if (await work() === 0) setProblem(nothing);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Das hat nicht geklappt');
    } finally {
      setBusy(null);
    }
  }

  async function uploads(files: File[]) {
    if (files.length > MAX_AI_PHOTOS) toast.warn(`Gemini bekommt nur die ersten ${MAX_AI_PHOTOS} Fotos`);
    const images = [];
    for (const file of files.slice(0, MAX_AI_PHOTOS)) images.push(await toUpload(file));
    return images;
  }

  function guessDays(names: string[]) {
    void run('Gemini schätzt die Haltbarkeit …', async () => {
      const { days } = await api.post<{ days: Record<string, ShelfDays> }>('/intake/ai/days', { names });
      setRows((current) => current.map((row) => (days[row.name] ? { ...row, days: days[row.name] as ShelfDays } : row)));
      return Object.keys(days).length;
    }, 'Dafür hatte Gemini keine Schätzung.');
  }

  function judge({ check, items }: Found) {
    if (!check || items.length === 0) return;
    setCheck(check.total === check.read
      ? { good: true, text: `Die Summe stimmt: ${formatMoney(check.total)}.` }
      : { good: false, text: `Auf dem Bon stehen ${formatMoney(check.total)}, gelesen wurden ${formatMoney(check.read)}. Bitte vergleichen, ob etwas fehlt oder falsch ist.` });
  }

  /** Bon oder Packungen? Das entscheidet jedes Foto für sich. */
  function readPhotos(files: File[]) {
    void run('Fotos werden gelesen …', async () => {
      const { codes, receipt, blank } = await sortPhotos(files, ai);
      const before = latest.current.length;
      let all = latest.current;
      let seen = codes.length;
      if (codes.length > 0) all = add(await api.post<Found>('/intake/codes', { codes }));
      if (receipt) {
        const found = await api.post<Found>('/intake/receipt', { text: receipt });
        all = add(found, true);
        judge(found);
      }
      if (ai) {
        setBusy('Gemini sieht sich die Fotos an …');
        const images = await uploads(files);
        const known = all.map((row) => row.name).filter(Boolean);
        const unnamed = all.filter((row) => !row.name.trim() && row.barcode).map((row) => row.barcode);
        const found = await api.post<Found>('/intake/ai/photos', { images, known, unnamed });
        // Ein Kaufdatum steht nur auf dem Bon.
        all = add(found, Boolean(found.bought));
      }
      seen += all.length - before;
      if (blank > 0 && seen > 0) toast.warn(blank === 1 ? 'Auf einem Foto war nichts zu erkennen' : `Auf ${blank} Fotos war nichts zu erkennen`);
      // Alles schon erfasst ist kein Fehlschlag.
      return seen;
    }, ai ? 'Auf den Fotos war nichts zu erkennen.' : `Weder Barcode noch Kassenbon erkannt. Gerade von oben, nah und ohne Schatten hilft${features.gemini ? ', oder Gemini einschalten' : ''}.`);
  }

  function readText() {
    void run(ai ? 'Gemini liest die Bestellung …' : 'Bestellung wird gelesen …', async () => {
      const found = await api.post<Found>(ai ? '/intake/ai/text' : '/intake/text', { text });
      add(found);
      if (found.items.length > 0) setText('');
      return found.items.length;
    }, 'Darin habe ich keine Artikel gefunden.');
  }

  const inside = rows.filter((row) => !row.out);
  const outside = rows.filter((row) => row.out);
  const setOut = (key: string, out: boolean) => setRows(rows.map((row) => (row.key === key ? { ...row, out } : row)));
  const open = inside.filter((row) => !row.name.trim() || !row.location_id);
  const unknown = inside.filter((row) => row.name.trim() && row.location_id && !row.undated && !row.days && !dateOf(row).date).map((row) => row.name);
  const guessed = inside.some((row) => dateOf(row).estimated);
  const current = rows.find((row) => row.key === editing) ?? null;

  function store() {
    storeMany.mutate({ skipped: outside.map((row) => row.source || row.name), items: inside.map((row) => ({
      product_id: row.product_id,
      name: row.name.trim(),
      brand: row.brand,
      barcode: row.barcode,
      quantity: row.quantity,
      unit: row.unit,
      content_amount: row.content_amount,
      content_unit: row.content_unit,
      best_before: dateOf(row).date,
      best_before_estimated: dateOf(row).estimated,
      source: row.source ?? '',
      price: row.price,
      category_id: row.category_id,
      location_id: row.location_id,
    })) }, {
      onSuccess: (result) => {
        setRows([]);
        if (result.stored === 0) {
          toast.notify('Auswahl gemerkt');
          return;
        }
        toast.notify(`${result.stored} Artikel eingelagert`, result.undo);
        navigate('/bestand');
      },
    });
  }

  return (
    <Layout title="Mehrere auf einmal" subtitle={rows.length > 0 ? `${rows.length} zum Prüfen` : 'Kassenbon, Fotos oder Bestellung'} leading={<BackButton />}>
      <div className="stack">
        {rows.length > 0 ? (
          <section aria-labelledby="check-heading">
            <div className="section-title">
              <h2 id="check-heading">Bitte prüfen</h2>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => { if (window.confirm('Liste verwerfen?')) setRows([]); }}>Verwerfen</button>
            </div>

            {check ? <p className={`notice ${check.good ? 'notice--good' : 'notice--warning'}`} role="status" style={{ marginBottom: 'var(--space-3)' }}>{check.text}</p> : null}
            <Field label="Lagerort" htmlFor="everywhere">
              <select id="everywhere" className="select" value="" onChange={(event) => setRows(rows.map((row) => ({ ...row, location_id: Number(event.target.value) })))}>
                <option value="" disabled>Wie vorgeschlagen, oder alles nach …</option>
                {locations.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </Field>

            {inside.length === 0 ? <p className="small secondary" style={{ marginTop: 'var(--space-3)' }}>Nichts davon sieht nach Lagerware aus. Was doch ins Lager soll, unten antippen.</p> : null}
            <ul className="list" hidden={inside.length === 0} style={{ marginTop: 'var(--space-3)' }}>
              {inside.map((row) => {
                const product = products.data?.find((entry) => entry.id === row.product_id);
                const place = locations.data?.find((entry) => entry.id === row.location_id)?.name;
                const { date, estimated } = dateOf(row);
                return (
                  <li key={row.key}>
                    <button type="button" className="list__item" onClick={() => setEditing(row.key)}>
                      <ProductArt name={product?.name ?? row.name} category={product?.category_name ?? row.category} imageUrl={product?.image_url ?? null} size="sm" />
                      <span className="list__body">
                        <span className="list__title">{(product?.name ?? row.name) || row.barcode}</span>
                        <span className="list__meta">
                          <span className="truncate">
                            {[formatQuantity(row.quantity, row.unit), place, date ? `${estimated ? 'ca. ' : 'bis '}${formatShortDate(date)}` : null].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                      </span>
                      {!row.name.trim() ? <span className="badge badge--critical">Name fehlt</span>
                        : !place ? <span className="badge badge--critical">Lagerort</span>
                          : !row.sure ? <span className="badge badge--warning">Prüfen</span>
                            : !row.product_id ? <span className="badge">Neu</span> : null}
                      <IconChevron size={16} className="list__chevron" />
                    </button>
                  </li>
                );
              })}
            </ul>

            {outside.length > 0 ? (
              <section aria-labelledby="outside-heading" style={{ marginTop: 'var(--space-4)' }}>
                <h3 id="outside-heading">Bleibt draußen</h3>
                <p className="small secondary">Antippen, was doch ins Lager soll. Die App merkt es sich für den nächsten Bon.</p>
                <div className="chips chips--wrap" style={{ marginTop: 'var(--space-2)' }}>
                  {outside.map((row) => (
                    <button key={row.key} type="button" className="chip" aria-label={`${row.name} doch einlagern`} onClick={() => setOut(row.key, false)}>+ {row.name}</button>
                  ))}
                </div>
              </section>
            ) : null}
            {guessed ? <p className="small secondary" style={{ marginTop: 'var(--space-3)' }}>„ca.“ heißt geschätzt. Auf der Packung steht das richtige Datum, bei Fleisch und Fisch bitte immer nachsehen.</p> : null}
            {ai && features.estimate_date && unknown.length > 0 ? (
              <button type="button" className="btn btn--block" style={{ marginTop: 'var(--space-3)' }} disabled={busy !== null} onClick={() => guessDays(unknown)}>
                <IconSpark size={18} /> Haltbarkeit für {unknown.length} schätzen
              </button>
            ) : null}
            {open.length > 0 ? <p className="small secondary" style={{ marginTop: 'var(--space-3)' }}>Bei {open.length} {open.length === 1 ? 'Artikel fehlt' : 'Artikeln fehlt'} noch Name oder Lagerort. Zum Ergänzen antippen.</p> : null}
            {storeMany.isError ? <p className="notice notice--critical" role="alert" style={{ marginTop: 'var(--space-3)' }}>{storeMany.error.message}</p> : null}
            <button type="button" className="btn btn--primary btn--block" style={{ marginTop: 'var(--space-3)' }} disabled={open.length > 0 || storeMany.isPending || busy !== null} onClick={store}>
              {storeMany.isPending ? <span className="spinner" /> : inside.length > 0 ? `${inside.length} Artikel einlagern` : 'Nichts einlagern, Auswahl merken'}
            </button>
          </section>
        ) : null}

        {busy ? <p className="notice notice--info" role="status"><span className="spinner" /> {busy}</p> : null}
        {problem ? <p className="notice notice--warning" role="alert">{problem}</p> : null}

        {features.gemini ? (
          <section className="card card--padded" aria-label="Gemini">
            <Switch
              checked={withAi}
              onChange={(value) => { setWithAi(value); localStorage.setItem(USE_AI, value ? '1' : '0'); }}
              label="Mit Gemini lesen"
              hint="Genauer, auch ohne Barcode. Fotos und Text gehen dafür an Google."
            />
          </section>
        ) : null}

        <PhotoCard disabled={busy !== null} onFiles={readPhotos}>
          Kassenbon oder Packungen mit Barcode, die App erkennt selbst, was es ist. Bitte nicht beides vom selben Einkauf, sonst zählt es doppelt.
          {ai ? ' Kartendaten auf dem Bon am besten wegknicken.' : ''}
        </PhotoCard>

        <section className="card card--padded stack" aria-labelledby="order-heading">
          <h2 id="order-heading">Bestellung</h2>
          <Field label="Text der Bestellbestätigung" htmlFor="order-text" hint="In der E-Mail alles markieren, kopieren und hier einfügen. Ein eigener Zettel geht auch.">
            <textarea id="order-text" className="textarea" rows={5} value={text} onChange={(event) => setText(event.target.value)} placeholder={'2 x Rinderhack 500 g\n1 x Entrecôte 300 g'} />
          </Field>
          {ai ? <p className="small muted">Erkannte Adress- und Zahlungszeilen lässt die App weg, lösche sie sicherheitshalber selbst.</p> : null}
          <button type="button" className="btn btn--primary btn--block" disabled={!text.trim() || busy !== null} onClick={readText}>Artikel auslesen</button>
        </section>
      </div>

      {current ? (
        <RowSheet
          key={current.key}
          row={current}
          products={products.data ?? []}
          date={dateOf(current)}
          onClose={() => setEditing(null)}
          onRemove={() => { if (features.stock_only && current.name.trim()) setOut(current.key, true); else setRows(rows.filter((row) => row.key !== current.key)); setEditing(null); }}
          onSave={(next) => { setRows(rows.map((row) => (row.key === next.key ? next : row))); setEditing(null); }}
        />
      ) : null}
    </Layout>
  );
}

function PhotoCard({ disabled, onFiles, children }: {
  disabled: boolean;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}) {
  return (
    <section className="card card--padded stack" aria-labelledby="photos-heading">
      <h2 id="photos-heading">Fotos</h2>
      <p className="small secondary">{children}</p>
      {/* Das Feld liegt unsichtbar über dem Knopf: So öffnet der Fingertipp die
          Auswahl selbst, ohne Umweg über ein Skript. */}
      <div className={`btn btn--primary btn--block file-button${disabled ? ' file-button--off' : ''}`}>
        <IconCamera size={18} /> Fotografieren oder auswählen
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={disabled}
          aria-label="Fotografieren oder auswählen"
          // Erst vor der nächsten Auswahl leeren, solange wird noch gelesen.
          onClick={(event) => { event.currentTarget.value = ''; }}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            if (files.length > 0) onFiles(files);
          }}
        />
      </div>
    </section>
  );
}

function RowSheet({ row, products, date, onClose, onRemove, onSave }: {
  row: Row;
  products: Product[];
  date: { date: string | null; estimated: boolean };
  onClose: () => void;
  onRemove: () => void;
  onSave: (row: Row) => void;
}) {
  const locations = useLocations();
  const categories = useCategories();
  const meta = useMeta();
  const [draft, setDraft] = useState<Row>(row);
  const untouched = draft.best_before === row.best_before && !draft.undated && draft.location_id === row.location_id && draft.product_id === row.product_id;
  const estimated = untouched && date.estimated;
  const set = (change: Partial<Row>) => setDraft((current) => ({ ...current, ...change }));
  const maybe = draft.product_id ? null : products.find((product) => product.id === row.maybe_id);

  function choose(product: Product | null) {
    if (!product) {
      set({ product_id: null, unit: row.product_id ? 'Stk' : row.unit, quantity: row.product_id ? 1 : row.quantity });
      return;
    }
    set({
      product_id: product.id,
      name: product.name,
      unit: product.unit,
      quantity: product.id === row.product_id ? row.quantity : product.id === row.maybe_id ? row.maybe_quantity ?? row.quantity : row.quantity,
      location_id: product.default_location_id ?? draft.location_id,
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={row.name || 'Neuer Barcode'}
      description={[row.brand, row.barcode, row.source && row.source !== row.name ? `Auf dem Bon: ${row.source}` : null].filter(Boolean).join(' · ') || undefined}
      footer={
        <div className="btn-row">
          <button type="button" className="btn btn--danger" onClick={onRemove}><IconTrash size={18} /> Weglassen</button>
          <button type="button" className="btn btn--primary" disabled={!draft.name.trim() || draft.quantity <= 0} onClick={() => onSave({ ...draft, sure: true })}>Übernehmen</button>
        </div>
      }
    >
      <div className="stack">
        {maybe ? (
          <button type="button" className="btn btn--tint btn--block" onClick={() => choose(maybe)}>Ist das „{maybe.name}“?</button>
        ) : null}
        <Field label="Artikel" htmlFor="row-product">
          <select id="row-product" className="select" value={draft.product_id ?? ''} onChange={(event) => choose(products.find((product) => String(product.id) === event.target.value) ?? null)}>
            <option value="">Neu anlegen</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
        </Field>

        {draft.product_id ? null : (
          <>
            <Field label="Name" htmlFor="row-name">
              <input id="row-name" className="input" value={draft.name} onChange={(event) => set({ name: event.target.value })} />
            </Field>
            <div className="field-row">
              <Field label="Einheit" htmlFor="row-unit">
                <select id="row-unit" className="select" value={draft.unit} onChange={(event) => set({ unit: event.target.value })}>
                  {(meta.data?.units ?? ['Stk']).map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
              </Field>
              <Field label="Warengruppe" htmlFor="row-category">
                <select id="row-category" className="select" value={draft.category_id ?? ''} onChange={(event) => set({ category_id: event.target.value ? Number(event.target.value) : null })}>
                  <option value="">Ohne</option>
                  {categories.data?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                </select>
              </Field>
            </div>
            {draft.content_amount ? <p className="small secondary">Inhalt je {draft.unit}: {formatQuantity(draft.content_amount, draft.content_unit ?? '')}</p> : null}
          </>
        )}

        <Field label={`Menge in ${draft.unit}`}>
          <QuantityStepper value={draft.quantity} unit={draft.unit} step={products.find((product) => product.id === draft.product_id)?.package_size ?? 1} onChange={(quantity) => set({ quantity })} />
        </Field>
        <Field label="Lagerort" htmlFor="row-place">
          <select id="row-place" className="select" value={draft.location_id ?? ''} onChange={(event) => set({ location_id: event.target.value ? Number(event.target.value) : null })}>
            <option value="">Bitte wählen</option>
            {locations.data?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </Field>
        <DateField
          id="row-date"
          value={draft.best_before ?? (untouched ? date.date ?? '' : '')}
          onChange={(value) => set({ best_before: value || null, undated: !value })}
          hint={estimated ? 'Geschätzt. Bitte mit der Packung vergleichen.' : undefined}
        />
      </div>
    </Sheet>
  );
}
