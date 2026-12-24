import { isoInDays } from './seed';
// Dieselbe Zuordnung wie im Server.
// @ts-expect-error JavaScript ohne Typangaben
import { assessIngredients, mergeIngredients, norm, readIngredient, summarizeRecipe } from '../../../server/src/lib/kitchen.js';

type Row = Record<string, any>;
export interface FoodLink { mode: string; product_id: number | null }

const RECIPES: Array<{ slug: string; name: string; time: string; servings: number; items: Array<[number, string, string]> }> = [
  { slug: 'spaghetti-tomatensauce', name: 'Spaghetti mit Tomatensauce', time: '25 Min.', servings: 4,
    items: [[500, 'g', 'Spaghetti'], [700, 'g', 'Passierte Tomaten'], [1, '', 'Zwiebel'], [2, 'EL', 'Olivenöl'], [1, 'Prise', 'Salz']] },
  { slug: 'pfannkuchen', name: 'Pfannkuchen', time: '20 Min.', servings: 2,
    items: [[250, 'g', 'Mehl'], [500, 'ml', 'Milch'], [3, '', 'Ei'], [30, 'g', 'Butter']] },
  { slug: 'chili-con-carne', name: 'Chili con Carne', time: '45 Min.', servings: 4,
    items: [[500, 'g', 'Hackfleisch'], [800, 'g', 'Kidneybohnen'], [400, 'g', 'Mais'], [2, '', 'Zwiebel'], [200, 'g', 'Basmatireis']] },
  { slug: 'apfel-joghurt-muesli', name: 'Apfel-Joghurt-Müsli', time: '10 Min.', servings: 2,
    items: [[1, '', 'Apfel'], [300, 'g', 'Naturjoghurt'], [100, 'g', 'Haferflocken'], [1, 'EL', 'Honig']] },
  { slug: 'haehnchencurry', name: 'Hähnchencurry', time: '35 Min.', servings: 4,
    items: [[600, 'g', 'Hähnchenbrust'], [400, 'ml', 'Kokosmilch'], [250, 'g', 'Reis'], [2, 'EL', 'Currypulver']] },
];

function entries(recipe: (typeof RECIPES)[number], scale = 1): Row[] {
  return recipe.items.map(([quantity, unit, name]) => readIngredient({
    food: { id: norm(name), name }, unit: unit ? { name: unit } : null, quantity,
  }, null, scale));
}

export function demoRecipes(products: Row[], links: Map<string, FoodLink>, expiring: Set<number>) {
  return RECIPES.map((recipe): Row => ({
    id: recipe.slug, slug: recipe.slug, name: recipe.name, image: false, total_time: recipe.time,
    ...summarizeRecipe(assessIngredients(mergeIngredients(entries(recipe)), products, links), expiring),
  })).sort((a, b) => b.score - a.score);
}

export function demoRecipe(slug: string, servings: number | null, products: Row[], links: Map<string, FoodLink>) {
  const recipe = RECIPES.find((row) => row.slug === slug);
  if (!recipe) return null;
  const rows: Row[] = assessIngredients(entries(recipe, (servings ?? recipe.servings) / recipe.servings), products, links);

  return {
    id: slug, slug, name: recipe.name, image: false, total_time: recipe.time,
    servings: servings ?? recipe.servings, base_servings: recipe.servings, url: 'https://mealie.io',
    ingredients: rows.map((row) => ({
      ...row,
      book: row.state === 'have' ? row.needed : row.state === 'short' ? Math.round((row.needed - row.missing) * 1000) / 1000 : 0,
    })),
  };
}

export function demoPlan(products: Row[], links: Map<string, FoodLink>, shopping: Row[]) {
  const days: Array<[number, number]> = [[0, 0], [1, 2], [3, 4]];
  const list = days.flatMap(([, index]) => entries(RECIPES[index]!).map((row): Row => ({ ...row, recipe: RECIPES[index]!.name })));
  const rows: Row[] = assessIngredients(mergeIngredients(list), products, links);

  return {
    start: isoInDays(0), end: isoInDays(6), target: 'Einkaufsliste',
    meals: days.map(([day, index], id) => ({
      id, date: isoInDays(day), meal: 'Abendessen', name: RECIPES[index]!.name, slug: RECIPES[index]!.slug,
    })),
    ingredients: rows.map((row): Row => ({
      ...row,
      on_list: shopping.some((item) => !item.done
        && ((row.product && item.product_id === row.product.id) || norm(item.name) === norm(row.name))),
    })),
  };
}
