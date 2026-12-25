import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductArt } from '../components/Art';
import { BackButton } from '../components/BackButton';
import { BarcodeCamera } from '../components/BarcodeCamera';
import { DateField } from '../components/DateField';
import { IconCheck, IconPlus, IconStock } from '../components/Icons';
import { Layout } from '../components/Layout';
import { Sheet } from '../components/Sheet';
import { Field, QuantityStepper } from '../components/ui';
import { useToast } from '../components/Toast';
import { api } from '../api/client';
import {
  useBarcodeLookup,
  useCategories,
  useCreateProduct,
  useDeleteShoppingItem,
  useLocations,
  useMeta,
  useProducts,
  usePurchase,
  usePurchaseShoppingItem,
  useShoppingList,
  useUpdateProduct,
} from '../api/hooks';
import { addDaysIso, formatDate, formatQuantity } from '../lib/format';
import { useFeatures } from '../lib/features';
import { productFromLabel } from '../lib/scan-code';
import type { Product, ShoppingItem } from '../types';

/** Was gerade in der Hand liegt. */
interface InHand {
  key: number;
  product: Product | null;
  name: string;
  brand: string | null;
  barcode: string | null;
  item: ShoppingItem | null;
}

interface Stored {
  key: number;
  name: string;
  category: string | null;
  image: string | null;
  text: string;
}

let counter = 0;

/** Einkauf einräumen: scannen, Datum, weiter – ohne Umweg über die Artikelseite. */
export function PutAwayPage() {
  const list = useShoppingList();
  const lookup = useBarcodeLookup();
  const toast = useToast();
  const features = useFeatures();
  const [hand, setHand] = useState<InHand | null>(null);
  const [stored, setStored] = useState<Stored[]>([]);
  const [code, setCode] = useState('');
  const [lastLocation, setLastLocation] = useState<number | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);
  // Neuer Schlüssel startet die Kamera nach jedem Fund frisch.
  const [round, setRound] = useState(0);

  const bought = list.data?.filter((item) => item.done) ?? [];

  function take(next: Omit<InHand, 'key'>) {
    counter += 1;
    setHand({ key: counter, ...next });
  }

  function putDown() {
    setHand(null);
    setCode('');
    setRound((value) => value + 1);
  }

  async function resolve(raw: string) {
    setLastCode(raw);
    try {
      const own = productFromLabel(raw);
      const found = own
        ? { product: await api.get<Product>(`/products/${own}`), suggestion: null, barcode: null }
        : await lookup.mutateAsync(raw);
      take({
        product: found.product,
        name: found.product?.name ?? found.suggestion?.name ?? '',
        brand: found.suggestion?.brand ?? null,
        barcode: found.barcode,
        item: list.data?.find((item) => found.product && item.product_id === found.product.id) ?? null,
      });
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Nachschlagen fehlgeschlagen');
      putDown();
    }
  }

  async function takeFromList(item: ShoppingItem) {
    try {
      const product = item.product_id ? await api.get<Product>(`/products/${item.product_id}`) : null;
      take({ product, name: item.name, brand: null, barcode: null, item });
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Artikel nicht gefunden');
    }
  }

  return (
    <Layout
      title="Einräumen"
      subtitle={stored.length > 0 ? `${stored.length} eingeräumt` : 'Einen nach dem anderen scannen'}
      leading={<BackButton />}
    >
      <div className="stack">
        {hand ? <div className="viewfinder" aria-hidden="true" /> : (
          <BarcodeCamera key={round} skip={lastCode} onCode={(text) => void resolve(text)} />
        )}

        <form
          className="row"
          style={{ gap: 'var(--space-2)' }}
          onSubmit={(event) => { event.preventDefault(); if (code.trim()) void resolve(code.trim()); }}
        >
          <input
            className="input"
            inputMode="numeric"
            placeholder="Barcode eintippen"
            aria-label="Barcode eintippen"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button type="submit" className="btn" disabled={!code.trim() || lookup.isPending}>Suchen</button>
        </form>

        {features.bulk ? (
          <Link to="/einraeumen/mehrere" className="btn btn--tint btn--block"><IconStock size={18} /> Mehrere auf einmal</Link>
        ) : null}

        <button
          type="button"
          className="btn btn--block"
          onClick={() => take({ product: null, name: '', brand: null, barcode: null, item: null })}
        >
          <IconPlus size={18} /> Ohne Barcode
        </button>

        {bought.length > 0 ? (
          <section aria-labelledby="bought-heading">
            <div className="section-title">
              <h2 id="bought-heading">Noch im Wagen</h2>
              <span className="small muted">{bought.length}</span>
            </div>
            <ul className="list">
              {bought.map((item) => (
                <li key={item.id}>
                  <button type="button" className="list__item" onClick={() => void takeFromList(item)}>
                    <ProductArt name={item.name} category={item.category_name} imageUrl={item.image_url} size="sm" />
                    <span className="list__body"><span className="list__title">{item.name}</span></span>
                    <span className="list__value">{formatQuantity(item.quantity, item.unit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {stored.length > 0 ? (
          <section aria-labelledby="stored-heading">
            <div className="section-title"><h2 id="stored-heading">Eingeräumt</h2></div>
            <ul className="list">
              {stored.map((entry) => (
                <li key={entry.key} className="list__item">
                  <ProductArt name={entry.name} category={entry.category} imageUrl={entry.image} size="sm" />
                  <div className="list__body">
                    <div className="list__title">{entry.name}</div>
                    <div className="list__meta"><span className="truncate">{entry.text}</span></div>
                  </div>
                  <IconCheck size={18} className="list__done" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {hand ? (
        <StoreSheet
          key={hand.key}
          hand={hand}
          lastLocation={lastLocation}
          onClose={putDown}
          onStored={(entry, location) => {
            setStored((current) => [entry, ...current]);
            setLastLocation(location);
            putDown();
          }}
        />
      ) : null}
    </Layout>
  );
}

function StoreSheet({ hand, lastLocation, onClose, onStored }: {
  hand: InHand;
  lastLocation: number | null;
  onClose: () => void;
  onStored: (entry: Stored, location: number | null) => void;
}) {
  const locations = useLocations();
  const categories = useCategories();
  const products = useProducts();
  const meta = useMeta();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const purchase = usePurchase();
  const purchaseItem = usePurchaseShoppingItem();
  const deleteItem = useDeleteShoppingItem();
  const toast = useToast();

  const [existingId, setExistingId] = useState('');
  const existing = useMemo(
    () => products.data?.find((row) => String(row.id) === existingId) ?? null,
    [products.data, existingId],
  );
  const product = hand.product ?? existing;

  const [name, setName] = useState(hand.name);
  const [unit, setUnit] = useState('Stk');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState(hand.item?.quantity ?? hand.product?.package_size ?? 1);
  const [location, setLocation] = useState<number | null>(hand.product?.default_location_id ?? lastLocation);
  const [bestBefore, setBestBefore] = useState(
    hand.product?.default_shelf_life_days ? addDaysIso(hand.product.default_shelf_life_days) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function store() {
    setError(null);
    setBusy(true);

    try {
      let target = product;
      if (!target) {
        target = await createProduct.mutateAsync({
          name: name.trim(),
          brand: hand.brand,
          barcode: hand.barcode,
          unit,
          category_id: category ? Number(category) : null,
          default_location_id: location,
        });
      } else if (existing && hand.barcode && !existing.barcode) {
        // Beim nächsten Mal wird er am Barcode erkannt.
        await updateProduct.mutateAsync({ id: existing.id, barcode: hand.barcode });
      }

      const booking = { quantity, location_id: location, best_before: bestBefore || null };
      const { item } = hand;
      const result = item?.product_id
        ? await purchaseItem.mutateAsync({ id: item.id, ...booking })
        : await purchase.mutateAsync({ product_id: target.id, ...booking });
      if (item && !item.product_id) await deleteItem.mutateAsync(item.id);

      const place = locations.data?.find((row) => row.id === location)?.name;
      toast.notify(`${formatQuantity(quantity, target.unit)} ${target.name} eingeräumt`, result.undo);
      onStored({
        key: hand.key,
        name: target.name,
        category: target.category_name,
        image: target.image_url,
        text: [formatQuantity(quantity, target.unit), place, bestBefore ? `bis ${formatDate(bestBefore)}` : null]
          .filter(Boolean).join(' · '),
      }, location);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Einräumen fehlgeschlagen');
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={hand.product?.name ?? (hand.barcode ? 'Neuer Barcode' : 'Artikel einräumen')}
      description={hand.product?.brand ?? undefined}
      footer={
        <div className="btn-row">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Überspringen</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void store()}
            disabled={busy || quantity <= 0 || !location || (!product && !name.trim())}
          >
            {busy ? <span className="spinner" /> : 'Einräumen'}
          </button>
        </div>
      }
    >
      <div className="stack">
        {hand.product ? null : (
          <>
            <Field label="Artikel" htmlFor="store-existing">
              <select
                id="store-existing"
                className="select"
                value={existingId}
                onChange={(event) => {
                  const next = products.data?.find((row) => String(row.id) === event.target.value);
                  setExistingId(event.target.value);
                  if (next?.default_location_id) setLocation(next.default_location_id);
                  if (next?.default_shelf_life_days) setBestBefore(addDaysIso(next.default_shelf_life_days));
                }}
              >
                <option value="">Neu anlegen</option>
                {products.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </Field>

            {existing ? null : (
              <>
                <Field label="Name" htmlFor="store-name">
                  <input id="store-name" className="input" value={name} onChange={(event) => setName(event.target.value)} />
                </Field>
                <div className="field-row">
                  <Field label="Einheit" htmlFor="store-unit">
                    <select id="store-unit" className="select" value={unit} onChange={(event) => setUnit(event.target.value)}>
                      {(meta.data?.units ?? ['Stk']).map((row) => <option key={row} value={row}>{row}</option>)}
                    </select>
                  </Field>
                  <Field label="Warengruppe" htmlFor="store-category">
                    <select id="store-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
                      <option value="">Ohne</option>
                      {categories.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                    </select>
                  </Field>
                </div>
              </>
            )}
          </>
        )}

        <Field label={`Menge in ${product?.unit ?? unit}`}>
          <QuantityStepper value={quantity} unit={product?.unit ?? unit} step={product?.package_size ?? 1} onChange={setQuantity} />
        </Field>

        <Field label="Lagerort" htmlFor="store-place">
          <select
            id="store-place"
            className="select"
            value={location ?? ''}
            onChange={(event) => setLocation(event.target.value ? Number(event.target.value) : null)}
          >
            <option value="">Bitte wählen</option>
            {locations.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </Field>

        <DateField id="store-date" value={bestBefore} onChange={setBestBefore} />

        {error ? <p className="notice notice--critical" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  );
}
