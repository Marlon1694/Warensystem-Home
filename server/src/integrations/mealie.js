import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { getProductWithStock, listExpiring, listProductsWithStock, round3, UNITS } from '../lib/domain.js';
import { insertRow, updateRow } from '../lib/repository.js';
import {
  assessIngredients,
  mergeIngredients,
  norm,
  readIngredient,
  readUnit,
  summarizeRecipe,
} from '../lib/kitchen.js';

/**
 * Verbindung zu Mealie (geprüft gegen 3.29). Mealie bleibt die eine Stelle für
 * Rezepte und Wochenplan; das Warensystem steuert bei, was davon im Haus ist.
 */

const TIMEOUT_MS = 15_000;
const RECIPE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const DEFAULT_LIST = 'Wocheneinkauf';

/* Einstellungen ------------------------------------------------------------ */

function setting(key) {
  return db().prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? '';
}

function saveSetting(key, value) {
  db().prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, value);
}

function secret(key) {
  return db().prepare('SELECT value FROM secrets WHERE key = ?').get(key)?.value ?? '';
}

export function mealieConfig() {
  const url = setting('mealie_url');
  // Das Token gilt nur für die Adresse, für die es eingetragen wurde. Eine
  // eingespielte Sicherung kann es damit nicht an einen anderen Server lenken.
  const token = url && secret('mealie_token_for') === url ? secret('mealie_token') : '';
  return {
    enabled: setting('mealie_enabled') === '1' && Boolean(url && token),
    url,
    token,
    list: setting('mealie_list') || DEFAULT_LIST,
    sync: setting('mealie_sync') === '1',
  };
}

/** Für die Oberfläche: das Token selbst verlässt den Server nie. */
export function publicConfig() {
  const { url, token, list, sync, enabled } = mealieConfig();
  return { enabled, url, has_token: Boolean(token), list, sync };
}

export function saveConfig({ enabled, url, token, list, sync }) {
  let clean = setting('mealie_url');
  if (url !== undefined) {
    try {
      const parsed = new URL(String(url).trim());
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      clean = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
    } catch {
      throw HttpError.badRequest('Die Adresse muss vollständig sein, z. B. http://192.168.2.227:9925');
    }
    saveSetting('mealie_url', clean);
  }
  if (token) {
    const put = db().prepare(`INSERT INTO secrets (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
    put.run('mealie_token', String(token).trim());
    put.run('mealie_token_for', clean);
  }
  if (list !== undefined) saveSetting('mealie_list', String(list).trim().slice(0, 80) || DEFAULT_LIST);
  if (sync !== undefined) saveSetting('mealie_sync', sync ? '1' : '0');
  if (enabled !== undefined) saveSetting('mealie_enabled', enabled ? '1' : '0');
  cache.clear();
  return publicConfig();
}

export function forgetConnection() {
  saveSetting('mealie_enabled', '0');
  saveSetting('mealie_sync', '0');
  db().exec("DELETE FROM secrets WHERE key LIKE 'mealie_%'; DELETE FROM recipe_cache; DELETE FROM mealie_items;");
  cache.clear();
  return publicConfig();
}

/* Zugriff ------------------------------------------------------------------ */

async function raw(path, { method = 'GET', query, json, accept = 'application/json' } = {}) {
  const { url, token } = mealieConfig();
  if (!url || !token) throw HttpError.badRequest('Mealie ist nicht eingerichtet');

  const target = new URL(`${url}/api${path}`);
  for (const [key, value] of Object.entries(query ?? {})) target.searchParams.set(key, String(value));

  let response;
  try {
    response = await fetch(target, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Weiterleitungen könnten das Token woandershin tragen.
      redirect: 'manual',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        ...(json === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
    });
  } catch (error) {
    throw new HttpError(502, `Mealie ist unter ${url} nicht erreichbar. Läuft der Container?`, error.message);
  }

  if (response.ok) return response;
  if (response.status === 401) throw new HttpError(502, 'Mealie lehnt das Token ab. Bitte in Mealie ein neues anlegen.');
  if (response.status === 403) throw new HttpError(502, 'Das Mealie-Konto hinter dem Token darf das nicht.');
  if (response.status === 404) throw new HttpError(404, 'In Mealie nicht gefunden');
  throw new HttpError(502, `Mealie antwortete mit Fehler ${response.status}`, (await response.text()).slice(0, 300));
}

export async function mealie(path, options) {
  const response = await raw(path, options);
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    throw new HttpError(502, 'Unter dieser Adresse antwortet kein Mealie');
  }
}

/** Kurzlebiger Zwischenspeicher für Listen, die sich selten ändern. */
const cache = new Map();
async function cached(key, minutes, load) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await load();
  cache.set(key, { value, until: Date.now() + minutes * 60_000 });
  return value;
}

export const self = () => cached('self', 30, () => mealie('/users/self'));
const all = async (path) => (await mealie(path, { query: { perPage: -1 } })).items;
export const foods = () => cached('foods', 10, () => all('/foods'));
export const units = () => cached('units', 30, () => all('/units'));

export async function checkConnection() {
  const [about, user] = await Promise.all([mealie('/app/about'), mealie('/users/self')]);
  const [recipes, lists] = await Promise.all([
    mealie('/recipes', { query: { perPage: 1 } }),
    all('/households/shopping/lists'),
  ]);
  return {
    version: about.version,
    household: user.household ?? null,
    recipes: recipes.total,
    lists: lists.map((list) => list.name),
  };
}

export async function shoppingListId({ create = false } = {}) {
  const { list } = mealieConfig();
  const known = (await all('/households/shopping/lists')).find((row) => norm(row.name) === norm(list));
  if (known) return known.id;
  if (!create) return null;
  return (await mealie('/households/shopping/lists', { method: 'POST', json: { name: list } })).id;
}

/** Rezeptbilder laufen über den Server: https-Seiten dürfen kein http-Bild laden. */
export async function recipeImage(id) {
  const response = await raw(`/media/recipes/${id}/images/min-original.webp`, { accept: 'image/webp' });
  return Buffer.from(await response.arrayBuffer());
}

/* Rezepte ------------------------------------------------------------------ */

async function eachLimited(items, limit, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index]);
    }
  }));
  return results;
}

async function loadRecipe(slug, version = null) {
  const hit = version && db().prepare('SELECT * FROM recipe_cache WHERE slug = ?').get(slug);
  if (hit && hit.version === version && Date.now() - hit.fetched_at < RECIPE_MAX_AGE_MS) return JSON.parse(hit.data);

  const full = await mealie(`/recipes/${encodeURIComponent(slug)}`);
  const recipe = {
    id: full.id,
    slug: full.slug,
    name: full.name,
    image: Boolean(full.image),
    total_time: full.totalTime ?? null,
    servings: full.recipeServings || null,
    ingredients: (full.recipeIngredient ?? []).map((row) => ({
      quantity: row.quantity,
      unit: row.unit && { id: row.unit.id, name: row.unit.name, abbreviation: row.unit.abbreviation },
      food: row.food && {
        id: row.food.id,
        name: row.food.name,
        pluralName: row.food.pluralName,
        aliases: row.food.aliases,
        householdsWithIngredientFood: row.food.householdsWithIngredientFood,
      },
      note: row.note,
      display: row.display,
      originalText: row.originalText,
    })),
  };
  db().prepare(`INSERT INTO recipe_cache (slug, version, data, fetched_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET version = excluded.version, data = excluded.data, fetched_at = excluded.fetched_at`)
    .run(slug, version ?? full.updatedAt ?? '', JSON.stringify(recipe), Date.now());
  return recipe;
}

function links() {
  return new Map(db().prepare('SELECT * FROM food_links').all().map((row) => [row.food_key, row]));
}

function warnDays() {
  const days = Number(setting('expiry_warn_days'));
  return Number.isInteger(days) && days >= 0 ? days : 5;
}

function recipeUrl(user, slug) {
  return `${mealieConfig().url}/g/${user.groupSlug}/r/${slug}`;
}

/** Alle Rezepte danach geordnet, wie viel davon im Haus ist. */
export async function cookable() {
  const [user, summaries] = await Promise.all([self(), all('/recipes')]);
  const recipes = await eachLimited(summaries, 6, (row) => loadRecipe(row.slug, row.updatedAt ?? row.dateUpdated ?? ''));

  const known = new Set(summaries.map((row) => row.slug));
  for (const { slug } of db().prepare('SELECT slug FROM recipe_cache').all()) {
    if (!known.has(slug)) db().prepare('DELETE FROM recipe_cache WHERE slug = ?').run(slug);
  }

  const products = listProductsWithStock();
  const expiring = new Set(listExpiring(warnDays()).map((row) => row.product_id));
  const linked = links();

  return recipes
    .map((recipe) => {
      const entries = mergeIngredients(
        recipe.ingredients.map((row) => readIngredient(row, user.householdSlug)).filter(Boolean),
      );
      const rows = assessIngredients(entries, products, linked);
      return {
        id: recipe.id,
        slug: recipe.slug,
        name: recipe.name,
        image: recipe.image,
        total_time: recipe.total_time,
        ...summarizeRecipe(rows, expiring),
      };
    })
    // Rezepte ohne erfasste Zutaten sind nicht bewertbar.
    .filter((row) => row.total > 0)
    .sort((a, b) => b.score - a.score || a.missing.length - b.missing.length || a.name.localeCompare(b.name, 'de'));
}

/** Ein Rezept Zutat für Zutat, mit Vorschlag zum Ausbuchen. */
export async function recipeForCooking(slug, servings) {
  const [user, recipe] = await Promise.all([self(), loadRecipe(slug)]);
  const scale = servings && recipe.servings ? servings / recipe.servings : 1;
  const entries = mergeIngredients(
    recipe.ingredients.map((row) => readIngredient(row, user.householdSlug, scale)).filter(Boolean),
  );
  const rows = assessIngredients(entries, listProductsWithStock(), links()).map((row) => ({
    ...row,
    book: row.state === 'have' ? row.needed : row.state === 'short' ? round3(row.needed - row.missing) : 0,
  }));

  return {
    id: recipe.id,
    slug: recipe.slug,
    name: recipe.name,
    image: recipe.image,
    total_time: recipe.total_time,
    servings: servings ?? recipe.servings,
    base_servings: recipe.servings,
    url: recipeUrl(user, recipe.slug),
    ingredients: rows,
  };
}

/** Merkt in Mealie vor, wann zuletzt gekocht wurde. Darf scheitern. */
export async function markCooked(slug) {
  try {
    await mealie(`/recipes/${encodeURIComponent(slug)}/last-made`, {
      method: 'PATCH',
      json: { timestamp: new Date().toISOString() },
    });
    return true;
  } catch (error) {
    console.warn(`[mealie] "Zuletzt gekocht" nicht gesetzt: ${error.message}`);
    return false;
  }
}

/* Wochenplan --------------------------------------------------------------- */

const MEALS = {
  breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', side: 'Beilage',
  snack: 'Snack', drink: 'Getränk', dessert: 'Nachtisch',
};

export async function plan(start, end) {
  const [user, page] = await Promise.all([
    self(),
    mealie('/households/mealplans', { query: { start_date: start, end_date: end, perPage: -1 } }),
  ]);

  const entries = page.items.sort((a, b) => a.date.localeCompare(b.date));
  const slugs = [...new Set(entries.map((row) => row.recipe?.slug).filter(Boolean))];
  const recipes = new Map((await eachLimited(slugs, 6, (slug) => loadRecipe(slug))).map((row) => [row.slug, row]));

  const ingredients = entries.flatMap((entry) => {
    const recipe = recipes.get(entry.recipe?.slug);
    return (recipe?.ingredients ?? [])
      .map((row) => readIngredient(row, user.householdSlug, entry.recipeScale || 1))
      .filter(Boolean)
      .map((row) => ({ ...row, recipe: recipe.name }));
  });

  const onList = await openEntries();
  const rows = assessIngredients(mergeIngredients(ingredients), listProductsWithStock(), links())
    .map((row) => ({ ...row, on_list: onList(row) }));

  return {
    start,
    end,
    target: mealieConfig().sync ? `Mealie, „${mealieConfig().list}“` : 'Einkaufsliste',
    meals: entries.map((entry) => ({
      id: entry.id,
      date: entry.date,
      meal: MEALS[entry.entryType] ?? entry.entryType,
      name: entry.recipe?.name ?? entry.title ?? '',
      slug: entry.recipe?.slug ?? null,
    })),
    ingredients: rows,
  };
}

/** Prüft, ob eine Zutat schon offen auf der führenden Liste steht. */
async function openEntries() {
  if (mealieConfig().sync) {
    const listId = await shoppingListId();
    const items = listId ? (await mealie(`/households/shopping/lists/${listId}`)).listItems : [];
    const open = items.filter((item) => !item.checked);
    return (row) => open.some((item) =>
      (row.food_id && item.foodId === row.food_id) || norm(item.note) === norm(row.name));
  }
  const open = db().prepare('SELECT * FROM shopping_items WHERE done = 0').all();
  return (row) => open.some((item) =>
    (row.product && item.product_id === row.product.id) || norm(item.name) === norm(row.name));
}

/** Setzt Fehlendes auf die führende Liste. Bereits Notiertes bleibt unberührt. */
export async function addMissing(start, end, ids) {
  const current = await plan(start, end);
  const chosen = current.ingredients.filter((row) => ids.includes(row.id) && !row.on_list && row.state !== 'always');
  if (chosen.length === 0) return { added: 0, target: current.target };

  if (mealieConfig().sync) {
    const listId = await shoppingListId({ create: true });
    const allUnits = await units();
    await mealie('/households/shopping/items/create-bulk', {
      method: 'POST',
      json: chosen.map((row) => {
        const short = row.state === 'short';
        const unitId = short ? unitIdFor(row.product.unit, allUnits) : row.unit_id;
        return {
          shoppingListId: listId,
          quantity: (short ? row.missing : row.quantity) || 0,
          unitId: unitId ?? null,
          foodId: row.food_id,
          note: row.food_id ? '' : row.name,
        };
      }),
    });
  } else {
    for (const row of chosen) addLocally(row);
  }
  return { added: chosen.length, target: current.target };
}

function addLocally(row) {
  if (row.product && row.missing) {
    const product = getProductWithStock(row.product.id);
    const step = product.package_size ?? (readUnit(product.unit).kind === 'count' ? 1 : null);
    const quantity = step ? round3(Math.ceil(round3(row.missing / step)) * step) : row.missing;
    const existing = db().prepare('SELECT * FROM shopping_items WHERE product_id = ?').get(product.id);
    if (existing) updateRow('shopping_items', existing.id, { quantity, done: 0, source: 'manual' });
    else insertRow('shopping_items', { product_id: product.id, name: product.name, quantity, unit: product.unit });
    return;
  }

  const unit = UNITS.find((name) => norm(name) === norm(row.unit)) ?? (row.unit ? null : 'Stk');
  insertRow('shopping_items', {
    product_id: row.product?.id ?? null,
    // Küchenmaße wie "EL" kennt die Liste nicht – dann stehen sie im Namen.
    name: unit || !row.quantity ? row.name : `${row.name} (${String(row.quantity).replace('.', ',')} ${row.unit})`,
    quantity: unit && row.quantity > 0 ? row.quantity : 1,
    unit: unit ?? 'Stk',
  });
}

export function unitIdFor(name, list) {
  const wanted = readUnit(name);
  if (norm(name) === 'stk') return null;
  const found = list.find((unit) => {
    const own = [unit.name, unit.abbreviation].filter(Boolean).map(readUnit);
    return own.some((row) => row.kind !== 'other' && row.kind === wanted.kind
      && row.factor === wanted.factor && row.what === wanted.what);
  });
  return found?.id ?? null;
}
