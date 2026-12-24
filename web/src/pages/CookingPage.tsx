import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { IngredientRow } from '../components/IngredientRow';
import { IconCart, IconCheck, IconPot } from '../components/Icons';
import { Layout } from '../components/Layout';
import { LinkSheet } from '../components/LinkSheet';
import { RecipeImage } from '../components/RecipeImage';
import { ChipGroup, EmptyState, ErrorNotice, ListSkeleton, SearchInput } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAddMissing, useCookable, useMealPlan } from '../api/hooks';
import { useFeatures } from '../lib/features';
import type { CookableRecipe, Ingredient } from '../types';

export function CookingPage() {
  const features = useFeatures();
  const [tab, setTab] = useState<'recipes' | 'plan'>('recipes');

  return (
    <Layout title="Kochen" subtitle="Aus dem, was da ist" leading={<BackButton />}>
      {features.mealie ? (
        <div className="stack">
          <ChipGroup
            label="Ansicht"
            value={tab}
            onChange={setTab}
            options={[{ value: 'recipes', label: 'Was kann ich kochen?' }, { value: 'plan', label: 'Wochenplan' }]}
          />
          {tab === 'recipes' ? <Recipes /> : <Plan />}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={<IconPot size={30} />}
            title="Mealie ist nicht verbunden"
            hint="Verbinde deine Rezepte, dann siehst du hier, was dein Vorrat hergibt."
            action={<Link to="/einstellungen/mealie" className="btn btn--primary">Verbinden</Link>}
          />
        </div>
      )}
    </Layout>
  );
}

export function RecipeRow({ recipe }: { recipe: CookableRecipe }) {
  const complete = recipe.total > 0 && recipe.missing.length === 0;
  const detail = recipe.uses_expiring.length > 0
    ? `Verbraucht ${recipe.uses_expiring.join(', ')}`
    : complete ? 'Alles da' : `Fehlt: ${recipe.missing.slice(0, 3).join(', ')}${recipe.missing.length > 3 ? ' …' : ''}`;

  return (
    <Link to={`/kochen/${encodeURIComponent(recipe.slug)}`} className="list__item">
      <RecipeImage id={recipe.id} has={recipe.image} />
      <span className="list__body">
        <span className="list__title">{recipe.name}</span>
        <span className="list__meta"><span className="truncate">{recipe.total > 0 ? detail : 'Ohne lesbare Zutaten'}</span></span>
      </span>
      {recipe.total > 0 ? (
        <span className={complete ? 'badge badge--good' : 'badge'}>
          {complete ? <IconCheck size={13} /> : null}{recipe.ready} von {recipe.total}
        </span>
      ) : null}
    </Link>
  );
}

function Recipes() {
  const recipes = useCookable();
  const [search, setSearch] = useState('');
  const shown = recipes.data?.filter((recipe) => recipe.name.toLowerCase().includes(search.trim().toLowerCase())) ?? [];

  if (recipes.isPending) return <ListSkeleton rows={6} />;
  if (recipes.isError) return <ErrorNotice error={recipes.error} onRetry={() => void recipes.refetch()} />;

  return (
    <>
      <SearchInput value={search} onChange={setSearch} placeholder="Rezept suchen" />
      {shown.length > 0 ? (
        <ul className="list">
          {shown.slice(0, 100).map((recipe) => <li key={recipe.id}><RecipeRow recipe={recipe} /></li>)}
        </ul>
      ) : (
        <div className="card"><EmptyState title={search ? 'Kein Rezept gefunden' : 'In Mealie liegen noch keine Rezepte'} /></div>
      )}
    </>
  );
}

const day = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const needsBuying = (row: Ingredient) => (row.state === 'missing' || row.state === 'short') && !row.on_list;

function Plan() {
  const plan = useMealPlan();
  const add = useAddMissing();
  const toast = useToast();
  const [linking, setLinking] = useState<Ingredient | null>(null);
  // Fehlendes ist von selbst ausgewählt, abweichende Wünsche stehen hier.
  const [picked, setPicked] = useState<Record<string, boolean>>({});

  if (plan.isPending) return <ListSkeleton rows={6} />;
  if (plan.isError) return <ErrorNotice error={plan.error} onRetry={() => void plan.refetch()} />;

  const { meals, ingredients, target } = plan.data;
  if (meals.length === 0) {
    return <div className="card"><EmptyState icon={<IconPot size={30} />} title="Für die nächsten sieben Tage ist nichts geplant" hint="Der Wochenplan kommt aus Mealie." /></div>;
  }

  const isPicked = (row: Ingredient) => !row.on_list && (picked[row.id] ?? needsBuying(row));
  const chosen = ingredients.filter(isPicked);
  const groups: Array<[string, Ingredient[]]> = [
    ['Fehlt', ingredients.filter((row) => row.state === 'missing' || row.state === 'short')],
    ['Bitte klären', ingredients.filter((row) => row.state === 'unsure' || row.state === 'amount_unknown')],
    ['Vorrätig', ingredients.filter((row) => row.state === 'have' || row.state === 'always')],
  ];

  async function buy() {
    try {
      const { added } = await add.mutateAsync(chosen.map((row) => row.id));
      setPicked({});
      toast.notify(`${added} ${added === 1 ? 'Zutat' : 'Zutaten'} auf „${target}“`);
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Hinzufügen fehlgeschlagen');
    }
  }

  return (
    <>
      <ul className="list">
        {meals.map((meal) => {
          const body = (
            <>
              <span className="badge">{day.format(new Date(`${meal.date}T00:00:00`))}</span>
              <span className="list__body"><span className="list__title">{meal.name}</span></span>
              <span className="small muted">{meal.meal}</span>
            </>
          );
          return (
            <li key={meal.id}>
              {meal.slug
                ? <Link to={`/kochen/${encodeURIComponent(meal.slug)}`} className="list__item">{body}</Link>
                : <div className="list__item">{body}</div>}
            </li>
          );
        })}
      </ul>

      {groups.map(([title, rows]) => (rows.length > 0 ? (
        <section key={title}>
          <div className="section-title"><h2>{title}</h2><span className="small muted">{rows.length}</span></div>
          <ul className="list">
            {rows.map((row) => (
              <IngredientRow
                key={row.id}
                row={row}
                onOpen={() => setLinking(row)}
                leading={
                  <button
                    type="button"
                    className="tick"
                    aria-pressed={isPicked(row)}
                    disabled={row.on_list}
                    onClick={() => setPicked((current) => ({ ...current, [row.id]: !isPicked(row) }))}
                  >
                    <IconCheck size={16} />
                    <span className="visually-hidden">{row.name} einkaufen</span>
                  </button>
                }
              />
            ))}
          </ul>
        </section>
      ) : null))}

      <button type="button" className="btn btn--primary btn--block" disabled={chosen.length === 0 || add.isPending} onClick={() => void buy()}>
        <IconCart size={18} /> {chosen.length > 0 ? `${chosen.length} auf die Einkaufsliste` : 'Nichts zu besorgen'}
      </button>

      {linking ? <LinkSheet row={linking} onClose={() => setLinking(null)} /> : null}
    </>
  );
}
