import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConsume, useProduct, useProducts } from '../api/hooks';
import { formatDate, formatQuantity } from '../lib/format';
import type { Product, ProductDetail, StockBatch } from '../types';
import { ProductArt } from './Art';
import { IconCheck, IconTrash } from './Icons';
import { Sheet } from './Sheet';
import type { Booking } from './StoreSheet';
import { Field, QuantityStepper } from './ui';

const untilText = (batch: StockBatch) => (batch.best_before
  ? `${batch.best_before_estimated ? 'ca.' : 'bis'} ${formatDate(batch.best_before)}` : 'ohne Datum');

/** Üblich ist eine Packung; Abgewogenes ohne Packungsgröße geht als Ganzes. */
function usualAmount(product: Product, batch: StockBatch | undefined) {
  if (!batch) return 0;
  if (!product.package_size && ['g', 'kg', 'ml', 'l'].includes(product.unit)) return batch.quantity;
  return Math.min(product.package_size ?? 1, batch.quantity);
}

/** Entnehmen: Die Posten kommen in Verbrauchsreihenfolge, der erste ist vorgewählt. */
export function TakeSheet({ id, onClose, onTaken }: { id: number; onClose: () => void; onTaken: (booking: Omit<Booking, 'key'>) => void }) {
  const { data, isError, error, isFetching } = useProduct(id);
  // Erst mit frischem Stand zeigen: Das Formular hält die Posten danach fest.
  const ready = useRef(false);
  if (data && !isFetching) ready.current = true;
  if (!data || !ready.current) {
    return <Sheet open onClose={onClose} title="Entnehmen">{isError ? <p className="notice notice--critical" role="alert">{error.message}</p> : <span className="spinner" />}</Sheet>;
  }
  return <TakeForm product={data} onClose={onClose} onTaken={onTaken} />;
}

function TakeForm({ product, onClose, onTaken }: { product: ProductDetail; onClose: () => void; onTaken: (booking: Omit<Booking, 'key'>) => void }) {
  const consume = useConsume();
  // Beim Öffnen festgehalten, damit sich beim Buchen nichts unter dem Finger verschiebt.
  const [batches] = useState(product.batches);
  const [picked, setPicked] = useState(batches[0]?.id ?? null);
  const batch = batches.find((row) => row.id === picked);
  const [quantity, setQuantity] = useState(() => usualAmount(product, batch));
  const tooMuch = batch !== undefined && quantity > batch.quantity;

  function book(type: 'consume' | 'waste') {
    if (!batch) return;
    consume.mutate({ product_id: product.id, quantity, type, stock_item_id: batch.id }, {
      onSuccess: ({ undo }) => onTaken({
        name: product.name,
        category: product.category_name,
        image: product.image_url,
        amount: formatQuantity(quantity, product.unit),
        done: type === 'waste' ? 'entsorgt' : 'verbraucht',
        text: [formatQuantity(quantity, product.unit), type === 'waste' ? 'entsorgt' : 'verbraucht', batch.location_name].join(' · '),
        undo,
      }),
    });
  }

  const blocked = consume.isPending || quantity <= 0 || tooMuch;
  return (
    <Sheet
      open
      onClose={onClose}
      title={product.name}
      description={`Bestand: ${formatQuantity(product.total_quantity, product.unit)}`}
      footer={batch ? (
        <div className="btn-row">
          <button type="button" className="btn" disabled={blocked} onClick={() => book('waste')}><IconTrash size={18} /> Entsorgt</button>
          <button type="button" className="btn btn--primary" disabled={blocked} onClick={() => book('consume')}><IconCheck size={18} /> Verbraucht</button>
        </div>
      ) : <button type="button" className="btn btn--block" onClick={onClose}>Schließen</button>}
    >
      {batch ? (
        <div className="stack">
          <div className="field" role="group" aria-label="Welche Packung?">
            <span className="field__label">Welche Packung?</span>
            {batches.map((row, index) => (
              <button
                key={row.id}
                type="button"
                className="choice"
                aria-pressed={row.id === picked}
                onClick={() => { setPicked(row.id); setQuantity(usualAmount(product, row)); }}
              >
                <span>
                  {untilText(row)}{row.opened ? ', geöffnet' : ''}
                  <span className="small secondary" style={{ display: 'block' }}>
                    {row.location_name}{index === 0 && batches.length > 1 ? ' · zuerst verbrauchen' : ''}
                  </span>
                </span>
                <strong className="numeric">{formatQuantity(row.quantity, product.unit)}</strong>
              </button>
            ))}
          </div>
          <Field label={`Menge in ${product.unit}`}>
            <QuantityStepper value={quantity} unit={product.unit} step={product.package_size ?? 1} onChange={setQuantity} />
          </Field>
          {tooMuch ? <p className="notice notice--warning">Hier liegen nur {formatQuantity(batch.quantity, product.unit)}. Den Rest danach aus der nächsten Packung nehmen.</p> : null}
          {consume.isError ? <p className="notice notice--critical" role="alert">{consume.error.message}</p> : null}
        </div>
      ) : <p>Davon ist nichts mehr da.</p>}
    </Sheet>
  );
}

/** Nachsehen: Menge, Ort und Haltbarkeit, ohne zu buchen. */
export function LookSheet({ id, onClose, onTake, onStore }: { id: number; onClose: () => void; onTake: () => void; onStore: (product: Product) => void }) {
  const { data, isError, error } = useProduct(id);
  return (
    <Sheet open onClose={onClose} title={data?.name ?? 'Nachsehen'} description={data?.brand ?? undefined}>
      {isError ? <p className="notice notice--critical" role="alert">{error.message}</p> : !data ? <span className="spinner" /> : (
        <div className="stack">
          <div className="row">
            <ProductArt name={data.name} category={data.category_name} imageUrl={data.image_url} size="lg" />
            <h2>{data.total_quantity > 0 ? formatQuantity(data.total_quantity, data.unit) : 'Nichts mehr da'}</h2>
          </div>
          {data.batches.length > 0 ? (
            <ul className="list">
              {data.batches.map((row) => (
                <li key={row.id} className="list__item">
                  <div className="list__body">
                    <div className="list__title">{row.location_name}</div>
                    <div className="list__meta">{untilText(row)}{row.opened ? ', geöffnet' : ''}</div>
                  </div>
                  <span className="list__value">{formatQuantity(row.quantity, data.unit)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="btn-row">
            <button type="button" className="btn" disabled={data.total_quantity <= 0} onClick={onTake}>Entnehmen</button>
            <button type="button" className="btn" onClick={() => onStore(data)}>Einlagern</button>
          </div>
          <Link to={`/artikel/${data.id}`} className="btn btn--ghost btn--block">Artikel öffnen</Link>
        </div>
      )}
    </Sheet>
  );
}

/** Für alles ohne Barcode, etwa selbst Eingefrorenes. */
export function PickSheet({ onClose, onPick }: { onClose: () => void; onPick: (id: number) => void }) {
  const products = useProducts();
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const rows = (products.data ?? []).filter((row) => row.total_quantity > 0 && `${row.name} ${row.brand ?? ''}`.toLowerCase().includes(wanted));
  return (
    <Sheet open onClose={onClose} title="Aus dem Bestand">
      <div className="stack">
        <input className="input" type="search" placeholder="Artikel suchen …" aria-label="Artikel suchen" value={search} onChange={(event) => setSearch(event.target.value)} />
        {rows.length > 0 ? (
          <ul className="list">
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" className="list__item" onClick={() => onPick(row.id)}>
                  <ProductArt name={row.name} category={row.category_name} imageUrl={row.image_url} size="sm" />
                  <span className="list__body"><span className="list__title">{row.name}</span></span>
                  <span className="list__value">{formatQuantity(row.total_quantity, row.unit)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : products.data ? <p className="secondary">{wanted ? 'Kein Treffer.' : 'Noch nichts eingelagert.'}</p> : <span className="spinner" />}
      </div>
    </Sheet>
  );
}
