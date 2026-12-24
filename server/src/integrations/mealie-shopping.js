import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { syncAllAutoShoppingItems } from '../lib/domain.js';
import { updateRow } from '../lib/repository.js';
import { norm } from '../lib/kitchen.js';
import { foods, mealie, mealieConfig, shoppingListId, unitIdFor, units } from './mealie.js';

/**
 * Gleicht die eigene Einkaufsliste mit einer Liste in Mealie ab. Mealie führt:
 * von dort holen Home Assistant und Bring! die Einträge ab.
 *
 * Eigene Einträge werden drüben angelegt, geändert und entfernt. Haken gelten
 * in beide Richtungen. Was in Mealie von anderer Seite dazukam, bleibt
 * unangetastet und wird hier nur angezeigt.
 */

const INTERVAL_MS = 2 * 60_000;
let running = null;
let timer = null;
let lastRun = 0;
export const syncState = { at: null, error: null };

const PATH = '/households/shopping/items';
const contentOf = (item) => JSON.stringify([item.name, item.quantity, item.unit]);

/** Nach Änderungen sofort (gebündelt), beim bloßen Ansehen höchstens alle 20 s. */
export function scheduleSync(reason = 'write') {
  if (!mealieConfig().enabled || !mealieConfig().sync) return;
  if (reason === 'read' && Date.now() - lastRun < 20_000) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncShopping(), reason === 'read' ? 0 : 1_000);
  timer.unref();
}

export function startShoppingSync() {
  setInterval(() => scheduleSync('read'), INTERVAL_MS).unref();
}

export function syncShopping() {
  if (!mealieConfig().enabled || !mealieConfig().sync) return Promise.resolve(false);
  running ??= run()
    .then(() => { syncState.at = new Date().toISOString(); syncState.error = null; return true; })
    .catch((error) => { syncState.error = error.message; console.warn(`[mealie] Abgleich: ${error.message}`); return false; })
    .finally(() => { running = null; lastRun = Date.now(); });
  return running;
}

async function run() {
  syncAllAutoShoppingItems();
  const listId = await shoppingListId({ create: true });
  const [allFoods, allUnits] = await Promise.all([foods(), units()]);
  const remote = new Map((await mealie(`/households/shopping/lists/${listId}`)).listItems.map((row) => [row.id, row]));

  // Wechsel der Liste: die alte Zuordnung gilt nicht mehr.
  db().prepare('DELETE FROM mealie_items WHERE list_id <> ?').run(listId);
  const local = new Map(db().prepare('SELECT * FROM shopping_items').all().map((row) => [row.id, row]));
  const pairs = db().prepare('SELECT * FROM mealie_items').all();

  for (const pair of pairs) {
    const mine = local.get(pair.shopping_item_id);
    const theirs = remote.get(pair.mealie_item_id);
    const forget = () => db().prepare('DELETE FROM mealie_items WHERE shopping_item_id = ?').run(pair.shopping_item_id);

    if (!mine) {
      if (theirs && !theirs.checked && !pair.adopted) await mealie(`${PATH}/${theirs.id}`, { method: 'DELETE' });
      forget();
      continue;
    }
    if (!theirs) {
      // Drüben entfernt: für den Haushalt ist der Eintrag damit erledigt.
      if (!mine.done && stillSame(mine)) updateRow('shopping_items', mine.id, { done: 1 });
      forget();
      continue;
    }

    const known = pair.checked === 1;
    const hereChanged = (mine.done === 1) !== known;
    const thereChanged = theirs.checked !== known;
    const checked = hereChanged ? mine.done === 1 : thereChanged ? theirs.checked : known;
    const content = contentOf(mine);
    const changes = {};
    if (checked !== theirs.checked) changes.checked = checked;
    if (!pair.adopted && content !== pair.content) Object.assign(changes, fields(mine, allFoods, allUnits));

    if (Object.keys(changes).length > 0) {
      await mealie(`${PATH}/${theirs.id}`, { method: 'PUT', json: { ...theirs, food: undefined, unit: undefined, ...changes } });
    }
    if (checked !== (mine.done === 1) && stillSame(mine)) updateRow('shopping_items', mine.id, { done: checked ? 1 : 0 });
    db().prepare('UPDATE mealie_items SET content = ?, checked = ? WHERE shopping_item_id = ?')
      .run(content, checked ? 1 : 0, mine.id);
  }

  const paired = new Set(db().prepare('SELECT mealie_item_id AS id FROM mealie_items').all().map((row) => row.id));
  const here = new Set(db().prepare('SELECT shopping_item_id AS id FROM mealie_items').all().map((row) => row.id));
  const handled = new Set(pairs.map((row) => row.shopping_item_id));

  for (const mine of local.values()) {
    if (mine.done || here.has(mine.id) || handled.has(mine.id)) continue;

    const data = fields(mine, allFoods, allUnits);
    // Steht es drüben schon, wird nichts doppelt angelegt.
    const twin = [...remote.values()].find((row) => !row.checked && !paired.has(row.id)
      && (data.foodId ? row.foodId === data.foodId : norm(row.note) === norm(data.note)));

    const result = twin ? null : await mealie(PATH, {
      method: 'POST',
      json: { shoppingListId: listId, checked: false, ...data },
    });
    // Gleiche Lebensmittel fasst Mealie zu einem Eintrag zusammen. Der gehört
    // dann nicht uns allein und wird wie ein vorgefundener behandelt.
    const merged = result && !result.createdItems?.length ? result.updatedItems?.[0] : null;
    const id = twin?.id ?? result?.createdItems?.[0]?.id ?? merged?.id;
    if (!id) throw new HttpError(502, 'Mealie hat den Eintrag nicht angelegt');

    paired.add(id);
    db().prepare(`INSERT INTO mealie_items (shopping_item_id, mealie_item_id, list_id, adopted, content)
      VALUES (?, ?, ?, ?, ?)`).run(mine.id, id, listId, twin || merged ? 1 : 0, contentOf(mine));
  }
}

/** Während des Abgleichs kann jemand denselben Eintrag angetippt haben. */
function stillSame(row) {
  const current = db().prepare('SELECT done FROM shopping_items WHERE id = ?').get(row.id);
  return current?.done === row.done;
}

function fields(item, allFoods, allUnits) {
  const link = item.product_id && db().prepare(
    "SELECT food_key FROM food_links WHERE mode = 'product' AND product_id = ? AND food_key LIKE 'f:%'",
  ).get(item.product_id);
  const food = link
    ? allFoods.find((row) => `f:${row.id}` === link.food_key)
    : allFoods.find((row) => norm(row.name) === norm(item.name) || norm(row.pluralName) === norm(item.name));

  const unitId = unitIdFor(item.unit, allUnits);
  // Kennt Mealie die Einheit nicht, steht sie wenigstens im Text.
  const extra = unitId || item.unit === 'Stk' ? '' : item.unit;
  return {
    quantity: item.quantity,
    unitId,
    foodId: food?.id ?? null,
    note: food ? extra : [item.name, extra && `(${extra})`].filter(Boolean).join(' '),
  };
}

/** Einträge in Mealie, die nicht von hier stammen, z. B. aus dem Wochenplan. */
export async function foreignItems() {
  const config = mealieConfig();
  if (!config.enabled || !config.sync) return { active: false, list: config.list, items: [], ...syncState };
  if (!syncState.at || running) await syncShopping();

  const listId = await shoppingListId();
  const items = listId ? (await mealie(`/households/shopping/lists/${listId}`)).listItems : [];
  const paired = new Set(db().prepare('SELECT mealie_item_id AS id FROM mealie_items').all().map((row) => row.id));
  return {
    active: true,
    list: config.list,
    ...syncState,
    items: items.filter((row) => !paired.has(row.id)).map((row) => ({
      id: row.id,
      name: row.display || row.food?.name || row.note,
      food: row.food?.name ?? row.note,
      done: row.checked,
    })),
  };
}

export async function checkForeign(id, done) {
  const item = await mealie(`${PATH}/${encodeURIComponent(id)}`);
  await mealie(`${PATH}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    json: { ...item, food: undefined, unit: undefined, checked: done },
  });
}
