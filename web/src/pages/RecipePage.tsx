import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { IngredientRow } from '../components/IngredientRow';
import { IconCheck, IconClock, IconPot } from '../components/Icons';
import { Layout } from '../components/Layout';
import { LinkSheet } from '../components/LinkSheet';
import { RecipeImage } from '../components/RecipeImage';
import { Sheet } from '../components/Sheet';
import { EmptyState, ErrorNotice, ListSkeleton, QuantityStepper } from '../components/ui';
import { useToast } from '../components/Toast';
import { useCooked, useRecipe } from '../api/hooks';
import { formatQuantity } from '../lib/format';
import type { Ingredient, RecipeDetail } from '../types';

export function RecipePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [servings, setServings] = useState<number | null>(null);
  const recipe = useRecipe(slug, servings);
  const [linking, setLinking] = useState<Ingredient | null>(null);
  const [cooked, setCooked] = useState(false);
  const data = recipe.data;

  return (
    <Layout title={data?.name ?? 'Rezept'} leading={<BackButton />}>
      {recipe.isPending ? <ListSkeleton rows={6} /> : null}
      {recipe.isError ? <ErrorNotice error={recipe.error} onRetry={() => void recipe.refetch()} /> : null}

      {data ? (
        <div className="stack">
          <RecipeImage id={data.id} has={data.image} large />

          <div className="row row--between row--wrap">
            {data.servings ? (
              <div className="row">
                <span className="small secondary">Portionen</span>
                <div style={{ width: 178 }}>
                  <QuantityStepper value={servings ?? data.servings} min={1} onChange={(value) => { if (value > 0) setServings(value); }} />
                </div>
              </div>
            ) : null}
            {data.total_time ? <span className="badge"><IconClock size={14} /> {data.total_time}</span> : null}
          </div>

          <section aria-labelledby="ingredients-heading">
            <div className="section-title">
              <h2 id="ingredients-heading">Zutaten</h2>
              <a className="small" href={data.url} target="_blank" rel="noreferrer">In Mealie öffnen</a>
            </div>
            {data.ingredients.length > 0 ? (
              <ul className="list">
                {data.ingredients.map((row) => <IngredientRow key={row.id} row={row} onOpen={() => setLinking(row)} />)}
              </ul>
            ) : <div className="card"><EmptyState title="Keine Zutaten hinterlegt" /></div>}
          </section>

          <button type="button" className="btn btn--primary btn--block" onClick={() => setCooked(true)}>
            <IconPot size={19} /> Gekocht – Zutaten ausbuchen
          </button>
        </div>
      ) : null}

      {linking ? <LinkSheet row={linking} onClose={() => setLinking(null)} /> : null}
      {cooked && data ? <CookedSheet recipe={data} onClose={() => setCooked(false)} /> : null}
    </Layout>
  );
}

/** Nichts wird ausgebucht, was hier nicht bestätigt wurde. */
function CookedSheet({ recipe, onClose }: { recipe: RecipeDetail; onClose: () => void }) {
  const cook = useCooked();
  const toast = useToast();
  const rows = recipe.ingredients.filter((row) => row.product && row.product.total_quantity > 0 && row.state !== 'always');
  const [amounts, setAmounts] = useState<Record<string, number>>(
    Object.fromEntries(rows.map((row) => [row.id, row.book ?? 0])),
  );
  const items = rows
    .map((row) => ({ product_id: row.product!.id, quantity: amounts[row.id] ?? 0 }))
    .filter((item) => item.quantity > 0);

  async function book() {
    try {
      const result = await cook.mutateAsync({ slug: recipe.slug, name: recipe.name, items });
      toast.notify(`${result.booked} Artikel ausgebucht`, result.undo);
      onClose();
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Ausbuchen fehlgeschlagen');
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Was hast du verbraucht?"
      description="Mengen anpassen, bei 0 bleibt der Artikel im Bestand."
      footer={
        <div className="btn-row">
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="button" className="btn btn--primary" onClick={() => void book()} disabled={items.length === 0 || cook.isPending}>
            {cook.isPending ? <span className="spinner" /> : <><IconCheck size={18} /> Ausbuchen</>}
          </button>
        </div>
      }
    >
      {rows.length === 0 ? <EmptyState title="Keine Zutat ist einem Artikel im Bestand zugeordnet" /> : (
        <ul className="stack">
          {rows.map((row) => {
            const product = row.product!;
            const small = product.unit === 'g' || product.unit === 'ml';
            const whole = product.unit === 'kg' || product.unit === 'l';
            return (
              <li key={row.id} className="cooked">
                <div className="list__body">
                  <div className="list__title">{product.name}</div>
                  <div className="small secondary">Vorhanden: {formatQuantity(product.total_quantity, product.unit)}</div>
                </div>
                <div className="cooked__amount">
                  <QuantityStepper
                    value={amounts[row.id] ?? 0}
                    unit={product.unit}
                    step={small ? 50 : whole ? 0.1 : 1}
                    onChange={(value) => setAmounts((current) => ({ ...current, [row.id]: Math.min(value, product.total_quantity) }))}
                  />
                  <span className="small muted">{product.unit}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
