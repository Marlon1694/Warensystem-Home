import { useState } from 'react';
import { Sheet } from './Sheet';
import { Field } from './ui';
import { useToast } from './Toast';
import { useLinkFood, useProducts, useUpdateProduct } from '../api/hooks';
import { formatQuantity, parseDecimal } from '../lib/format';
import type { Ingredient } from '../types';

/** Einheiten, aus denen sich die Menge schon ohne Angabe ergibt. */
const MEASURED = ['g', 'kg', 'ml', 'l'];

/** Einmal bestätigen, welcher Artikel zu einer Zutat gehört – danach gilt es immer. */
export function LinkSheet({ row, onClose }: { row: Ingredient; onClose: () => void }) {
  const products = useProducts();
  const link = useLinkFood();
  const updateProduct = useUpdateProduct();
  const toast = useToast();

  const [choice, setChoice] = useState(
    String(row.product?.id ?? row.suggestions[0]?.id ?? (row.state === 'always' ? 'always' : '')),
  );
  const chosen = products.data?.find((product) => String(product.id) === choice) ?? null;
  const [content, setContent] = useState('');
  const [contentUnit, setContentUnit] = useState('');

  const asksContent = Boolean(chosen && !MEASURED.includes(chosen.unit) && row.unit !== chosen.unit);
  const shownContent = content || (chosen?.content_amount ? String(chosen.content_amount).replace('.', ',') : '');
  const shownUnit = contentUnit || chosen?.content_unit || 'g';
  const suggested = new Set(row.suggestions.map((product) => product.id));

  async function save() {
    try {
      if (chosen) {
        const amount = parseDecimal(shownContent);
        if (asksContent && amount) {
          await updateProduct.mutateAsync({ id: chosen.id, content_amount: amount, content_unit: shownUnit });
        }
        await link.mutateAsync({ key: row.key, name: row.name, mode: 'product', product_id: chosen.id });
      } else {
        await link.mutateAsync({ key: row.key, name: row.name, mode: choice === 'always' ? 'always' : 'none' });
      }
      onClose();
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Speichern fehlgeschlagen');
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={row.name}
      description="Welcher Artikel ist das bei dir? Die App merkt es sich."
      footer={
        <div className="btn-row">
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="button" className="btn btn--primary" onClick={() => void save()} disabled={!choice || link.isPending}>
            Merken
          </button>
        </div>
      }
    >
      <div className="stack">
        <Field label="Artikel" htmlFor="link-product">
          <select id="link-product" className="select" value={choice} onChange={(event) => { setChoice(event.target.value); setContent(''); setContentUnit(''); }}>
            <option value="">Bitte wählen</option>
            <option value="always">Habe ich immer da</option>
            <option value="none">Führe ich nicht im Bestand</option>
            {row.suggestions.length > 0 ? (
              <optgroup label="Vorschläge">
                {row.suggestions.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
              </optgroup>
            ) : null}
            <optgroup label="Alle Artikel">
              {products.data?.filter((product) => !suggested.has(product.id)).map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </optgroup>
          </select>
        </Field>

        {chosen ? <p className="small secondary">Im Bestand: {formatQuantity(chosen.total_quantity, chosen.unit)}</p> : null}

        {asksContent && chosen ? (
          <div className="field-row">
            <Field label={`Inhalt je ${chosen.unit}`} htmlFor="link-content" hint="Damit die App umrechnen kann">
              <input id="link-content" className="input" inputMode="decimal" placeholder="z. B. 400" value={shownContent} onChange={(event) => setContent(event.target.value)} />
            </Field>
            <Field label="Einheit" htmlFor="link-content-unit">
              <select id="link-content-unit" className="select" value={shownUnit} onChange={(event) => setContentUnit(event.target.value)}>
                <option value="g">g</option><option value="ml">ml</option><option value="Stk">Stk</option>
              </select>
            </Field>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
