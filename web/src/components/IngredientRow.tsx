import type { ReactNode } from 'react';
import { ProductArt } from './Art';
import { formatQuantity } from '../lib/format';
import type { Ingredient } from '../types';

const BADGE: Record<Ingredient['state'], [string, string]> = {
  always: ['Immer da', 'badge'],
  have: ['Vorrätig', 'badge badge--good'],
  short: ['Zu wenig', 'badge badge--warning'],
  missing: ['Fehlt', 'badge badge--critical'],
  unsure: ['Zuordnen', 'badge badge--info'],
  amount_unknown: ['Menge klären', 'badge badge--info'],
};

/** Zutat mit Vorratsstand; Antippen öffnet die Zuordnung. */
export function IngredientRow({ row, leading, onOpen }: {
  row: Ingredient;
  leading?: ReactNode;
  onOpen: () => void;
}) {
  const [label, className] = BADGE[row.state];
  const amount = row.quantity > 0 ? formatQuantity(row.quantity, row.unit) : null;
  const stock = row.product
    ? `${row.product.name}: ${formatQuantity(row.product.total_quantity, row.product.unit)}`
    : row.note;

  return (
    <li className="list__item">
      {leading}
      <button type="button" className="ingredient" onClick={onOpen}>
        <ProductArt name={row.product?.name ?? row.name} category={row.product?.category_name ?? null} imageUrl={row.product?.image_url ?? null} size="sm" />
        <span className="list__body">
          <span className="list__title">{amount ? `${amount} ` : ''}{row.name}</span>
          {stock ? <span className="list__meta"><span className="truncate">{stock}</span></span> : null}
        </span>
        <span className={row.on_list ? 'badge badge--info' : className}>{row.on_list ? 'Auf der Liste' : label}</span>
      </button>
    </li>
  );
}
