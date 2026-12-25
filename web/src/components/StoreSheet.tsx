import { useMemo, useState } from 'react';
import {
  useCategories,
  useCreateProduct,
  useDeleteShoppingItem,
  useLocations,
  useMeta,
  useProducts,
  usePurchase,
  usePurchaseShoppingItem,
  useUpdateProduct,
} from '../api/hooks';
import { useFeatures } from '../lib/features';
import { addDaysIso, formatDate, formatQuantity } from '../lib/format';
import type { Product, ShoppingItem, Undo } from '../types';
// Dieselbe Tabelle wie im Server.
// @ts-expect-error JavaScript ohne Typangaben
import { estimateDate } from '../../../server/src/lib/shelf-life.js';
import { DateField } from './DateField';
import { Sheet } from './Sheet';
import { Field, QuantityStepper } from './ui';

/** Was gerade in der Hand liegt. */
export interface InHand {
  key: number;
  product: Product | null;
  name: string;
  brand: string | null;
  barcode: string | null;
  item: ShoppingItem | null;
}

/** Eine eben gebuchte Bewegung für die Liste unter der Kamera. */
export interface Booking {
  key: number;
  name: string;
  category: string | null;
  image: string | null;
  amount: string;
  done: 'eingelagert' | 'verbraucht' | 'entsorgt';
  text: string;
  undo?: Undo | undefined;
}

/** Eine Packung einlagern: Menge, Ort, Datum. Unbekanntes wird dabei angelegt. */
export function StoreSheet({ hand, lastLocation, onClose, onStored }: {
  hand: InHand;
  lastLocation: number | null;
  onClose: () => void;
  onStored: (entry: Booking, location: number | null) => void;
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
  const features = useFeatures();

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
  /** null, solange niemand ein Datum angefasst hat: dann gilt die Schätzung. */
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const kind = locations.data?.find((row) => row.id === location)?.kind;
  const guessed: string | null = !kind ? null
    : product?.default_shelf_life_days && kind !== 'freezer' ? addDaysIso(product.default_shelf_life_days)
      : features.estimate_date ? estimateDate({
        name: product?.name ?? name,
        category: product?.category_name ?? categories.data?.find((row) => String(row.id) === category)?.name ?? null,
      }, kind) : null;
  const bestBefore = typed ?? guessed ?? '';
  const estimated = typed === null && guessed !== null;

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

      const booking = { quantity, location_id: location, best_before: bestBefore || null, best_before_estimated: estimated };
      const { item } = hand;
      const result = item?.product_id
        ? await purchaseItem.mutateAsync({ id: item.id, ...booking })
        : await purchase.mutateAsync({ product_id: target.id, ...booking });
      if (item && !item.product_id) await deleteItem.mutateAsync(item.id);

      const place = locations.data?.find((row) => row.id === location)?.name;
      onStored({
        key: hand.key,
        done: 'eingelagert',
        amount: formatQuantity(quantity, target.unit),
        undo: result.undo,
        name: target.name,
        category: target.category_name,
        image: target.image_url,
        text: [formatQuantity(quantity, target.unit), place, bestBefore ? `${estimated ? 'ca.' : 'bis'} ${formatDate(bestBefore)}` : null]
          .filter(Boolean).join(' · '),
      }, location);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Einlagern fehlgeschlagen');
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={hand.product?.name ?? (hand.barcode ? 'Neuer Barcode' : 'Ohne Barcode')}
      description={hand.product ? [hand.product.brand, `Bestand: ${formatQuantity(hand.product.total_quantity, hand.product.unit)}`].filter(Boolean).join(' · ') : undefined}
      footer={
        <div className="btn-row">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Überspringen</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void store()}
            disabled={busy || quantity <= 0 || !location || (!product && !name.trim())}
          >
            {busy ? <span className="spinner" /> : 'Einlagern'}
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

        <DateField id="store-date" value={bestBefore} onChange={setTyped} hint={estimated ? 'Geschätzt. Bitte mit der Packung vergleichen.' : undefined} />

        {error ? <p className="notice notice--critical" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  );
}
