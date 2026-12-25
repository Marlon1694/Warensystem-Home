import { useEffect, useRef, useState } from 'react';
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
import { addDaysIso, formatQuantity, formatShortDate } from '../lib/format';
import { readCodes, toUpload } from '../lib/photo-codes';
import type { IntakeItem, Product, StorageLocation } from '../types';

interface Row extends IntakeItem {
  key: string;
  category_id: number | null;
  location_id: number | null;
}

/** Fotos und Mailprogramm werfen die App am Handy gern aus dem Speicher. */
const DRAFT = 'mehrere-entwurf';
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
  const picker = useRef<HTMLInputElement>(null);

  const [rows, setRows] = useState<Row[]>(readDraft);
  const [everywhere, setEverywhere] = useState<number | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [withAi, setWithAi] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (rows.length > 0) localStorage.setItem(DRAFT, JSON.stringify(rows));
    else localStorage.removeItem(DRAFT);
  }, [rows]);

  function toRow(item: IntakeItem): Row {
    const product = products.data?.find((row) => row.id === item.product_id);
    return {
      ...item,
      key: `${Date.now()}-${counter += 1}`,
      category_id: categories.data?.find((row) => row.name === item.category)?.id ?? null,
      location_id: product?.default_location_id ?? placeFor(item.storage, locations.data ?? []),
      best_before: item.best_before ?? (product?.default_shelf_life_days ? addDaysIso(product.default_shelf_life_days) : null),
    };
  }

  /** Hängt Gefundenes an. Ein schon erfasster Barcode kommt nicht doppelt, bekommt aber einen Namen. */
  function add(items: IntakeItem[], before: Row[]): Row[] {
    const known = before.map((row) => {
      const named = row.barcode && !row.name.trim() ? items.find((item) => item.barcode === row.barcode) : undefined;
      // Gezählt haben die Barcodes schon, das bleibt.
      return named ? { ...toRow(named), key: row.key, product_id: null, maybe_id: named.product_id ?? named.maybe_id ?? null, quantity: row.quantity, sure: false } : row;
    });
    const fresh = items.filter((item) => !item.barcode || !known.some((row) => row.barcode === item.barcode)).map(toRow);
    const next = [...known, ...fresh];
    setRows(next);
    return next;
  }

  async function run(label: string, work: () => Promise<number>, nothing: string) {
    setBusy(label);
    setProblem(null);
    try {
      if (await work() === 0) setProblem(nothing);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Das hat nicht geklappt');
    } finally {
      setBusy(null);
    }
  }

  function readPhotos(files: File[]) {
    const ai = withAi && features.gemini;
    void run('Barcodes werden gelesen …', async () => {
      const codes = await readCodes(files);
      let all = rows;
      if (codes.length > 0) all = add((await api.post<{ items: IntakeItem[] }>('/intake/codes', { codes })).items, all);
      if (ai) {
        if (files.length > MAX_AI_PHOTOS) toast.warn(`Gemini bekommt nur die ersten ${MAX_AI_PHOTOS} Fotos`);
        setBusy('Gemini sieht sich die Fotos an …');
        const images = [];
        for (const file of files.slice(0, MAX_AI_PHOTOS)) images.push(await toUpload(file));
        const known = all.map((row) => row.name).filter(Boolean);
        const unnamed = all.filter((row) => !row.name.trim() && row.barcode).map((row) => row.barcode);
        all = add((await api.post<{ items: IntakeItem[] }>('/intake/ai/photos', { images, known, unnamed })).items, all);
      }
      // Alles schon erfasst ist kein Fehlschlag.
      return codes.length + all.length - rows.length;
    }, ai ? 'Auf den Fotos war nichts zu erkennen.' : 'Kein Barcode erkannt. Näher heran oder heller hilft oft.');
  }

  function readText(ai: boolean) {
    void run(ai ? 'Gemini liest die Bestellung …' : 'Bestellung wird gelesen …', async () => {
      const { items } = await api.post<{ items: IntakeItem[] }>(ai ? '/intake/ai/text' : '/intake/text', { text });
      add(items, rows);
      if (items.length > 0) setText('');
      return items.length;
    }, 'Darin habe ich keine Artikel gefunden.');
  }

  const placeOf = (row: Row) => row.location_id ?? everywhere;
  const open = rows.filter((row) => !row.name.trim() || !placeOf(row));
  const current = rows.find((row) => row.key === editing) ?? null;

  function store() {
    storeMany.mutate(rows.map((row) => ({
      product_id: row.product_id,
      name: row.name.trim(),
      brand: row.brand,
      barcode: row.barcode,
      quantity: row.quantity,
      unit: row.unit,
      content_amount: row.content_amount,
      content_unit: row.content_unit,
      best_before: row.best_before,
      price: row.price,
      category_id: row.category_id,
      location_id: placeOf(row),
    })), {
      onSuccess: (result) => {
        setRows([]);
        toast.notify(`${result.stored} Artikel eingelagert`, result.undo);
        navigate('/bestand');
      },
    });
  }

  return (
    <Layout title="Mehrere auf einmal" subtitle={rows.length > 0 ? `${rows.length} zum Prüfen` : 'Fotos oder Bestellung'} leading={<BackButton />}>
      <div className="stack">
        {rows.length > 0 ? (
          <section aria-labelledby="check-heading">
            <div className="section-title">
              <h2 id="check-heading">Bitte prüfen</h2>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => { if (window.confirm('Liste verwerfen?')) setRows([]); }}>Verwerfen</button>
            </div>

            <Field label="Lagerort, wo noch keiner steht" htmlFor="everywhere">
              <select id="everywhere" className="select" value={everywhere ?? ''} onChange={(event) => setEverywhere(event.target.value ? Number(event.target.value) : null)}>
                <option value="">Bitte wählen</option>
                {locations.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </Field>

            <ul className="list" style={{ marginTop: 'var(--space-3)' }}>
              {rows.map((row) => {
                const product = products.data?.find((entry) => entry.id === row.product_id);
                const place = locations.data?.find((entry) => entry.id === placeOf(row))?.name;
                return (
                  <li key={row.key}>
                    <button type="button" className="list__item" onClick={() => setEditing(row.key)}>
                      <ProductArt name={product?.name ?? row.name} category={product?.category_name ?? row.category} imageUrl={product?.image_url ?? null} size="sm" />
                      <span className="list__body">
                        <span className="list__title">{(product?.name ?? row.name) || row.barcode}</span>
                        <span className="list__meta">
                          <span className="truncate">
                            {[formatQuantity(row.quantity, row.unit), place, row.best_before ? `bis ${formatShortDate(row.best_before)}` : null].filter(Boolean).join(' · ')}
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

            {open.length > 0 ? <p className="small secondary" style={{ marginTop: 'var(--space-3)' }}>Bei {open.length} {open.length === 1 ? 'Artikel fehlt' : 'Artikeln fehlt'} noch Name oder Lagerort. Zum Ergänzen antippen.</p> : null}
            {storeMany.isError ? <p className="notice notice--critical" role="alert" style={{ marginTop: 'var(--space-3)' }}>{storeMany.error.message}</p> : null}
            <button type="button" className="btn btn--primary btn--block" style={{ marginTop: 'var(--space-3)' }} disabled={open.length > 0 || storeMany.isPending || busy !== null} onClick={store}>
              {storeMany.isPending ? <span className="spinner" /> : `${rows.length} Artikel einlagern`}
            </button>
          </section>
        ) : null}

        {busy ? <p className="notice notice--info" role="status"><span className="spinner" /> {busy}</p> : null}
        {problem ? <p className="notice notice--warning" role="alert">{problem}</p> : null}

        <section className="card card--padded stack" aria-labelledby="photos-heading">
          <h2 id="photos-heading">{rows.length > 0 ? 'Weitere Fotos' : 'Fotos'}</h2>
          <p className="small secondary">Barcodes nach oben legen, mehrere Packungen je Foto sind in Ordnung.</p>
          {features.gemini ? (
            <Switch checked={withAi} onChange={setWithAi} label="Auch ohne Barcode erkennen" hint="Die Fotos gehen dafür an Google." />
          ) : null}
          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            aria-label="Fotos auswählen"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = '';
              if (files.length > 0) readPhotos(files);
            }}
          />
          <button type="button" className="btn btn--primary btn--block" disabled={busy !== null} onClick={() => picker.current?.click()}>
            <IconCamera size={18} /> Fotos aufnehmen oder wählen
          </button>
        </section>

        <section className="card card--padded stack" aria-labelledby="order-heading">
          <h2 id="order-heading">Bestellung</h2>
          <Field label="Text der Bestellbestätigung" htmlFor="order-text" hint="In der E-Mail alles markieren, kopieren und hier einfügen. Ein eigener Zettel geht auch.">
            <textarea id="order-text" className="textarea" rows={5} value={text} onChange={(event) => setText(event.target.value)} placeholder={'2 x Rinderhack 500 g\n1 x Entrecôte 300 g'} />
          </Field>
          <button type="button" className="btn btn--primary btn--block" disabled={!text.trim() || busy !== null} onClick={() => readText(false)}>Artikel auslesen</button>
          {features.gemini ? (
            <button type="button" className="btn btn--block" disabled={!text.trim() || busy !== null} onClick={() => readText(true)}>
              <IconSpark size={18} /> Mit Gemini auslesen
            </button>
          ) : null}
          {features.gemini ? <p className="small muted">Mit Gemini geht der Text an Google. Erkannte Adress- und Zahlungszeilen lässt die App weg, lösche sie sicherheitshalber selbst.</p> : null}
        </section>
      </div>

      {current ? (
        <RowSheet
          key={current.key}
          row={current}
          products={products.data ?? []}
          place={placeOf(current)}
          onClose={() => setEditing(null)}
          onRemove={() => { setRows(rows.filter((row) => row.key !== current.key)); setEditing(null); }}
          onSave={(next) => { setRows(rows.map((row) => (row.key === next.key ? next : row))); setEditing(null); }}
        />
      ) : null}
    </Layout>
  );
}

function RowSheet({ row, products, place, onClose, onRemove, onSave }: {
  row: Row;
  products: Product[];
  place: number | null;
  onClose: () => void;
  onRemove: () => void;
  onSave: (row: Row) => void;
}) {
  const locations = useLocations();
  const categories = useCategories();
  const meta = useMeta();
  const [draft, setDraft] = useState<Row>({ ...row, location_id: place });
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
      best_before: draft.best_before ?? (product.default_shelf_life_days ? addDaysIso(product.default_shelf_life_days) : null),
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={row.name || 'Neuer Barcode'}
      description={[row.brand, row.barcode].filter(Boolean).join(' · ') || undefined}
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
        <DateField id="row-date" value={draft.best_before ?? ''} onChange={(value) => set({ best_before: value || null })} />
      </div>
    </Sheet>
  );
}
