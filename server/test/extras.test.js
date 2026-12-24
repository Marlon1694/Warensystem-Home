import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workDir = mkdtempSync(join(tmpdir(), 'warensystem-extras-'));
Object.assign(process.env, {
  DATABASE_FILE: join(workDir, 'test.db'), BACKUP_DIR: join(workDir, 'backups'), OFF_ENABLED: 'false', TLS_MODE: 'off',
});

const { createApp } = await import('../src/index.js');
const { seedDefaults } = await import('../src/db/seed.js');
const { closeDatabase, db } = await import('../src/db/index.js');
const { matchLevel, toProductUnit } = await import('../src/lib/kitchen.js');
const { suggestMinStock } = await import('../src/routes/stats.js');

let server;
let fake;
let base;
let mealieUrl;
const calls = [];

/* Ein kleines Mealie: nur was das Warensystem davon braucht. */
const RECIPE_ID = '11111111-1111-4111-8111-111111111111';
const food = (id, name) => ({ id, name, pluralName: null, aliases: [], householdsWithIngredientFood: [] });
const RECIPE = {
  id: RECIPE_ID, slug: 'pfannkuchen', name: 'Pfannkuchen', recipeServings: 2, updatedAt: '2026-01-01T00:00:00',
  recipeIngredient: [
    { quantity: 500, unit: { id: 'u1', name: 'Milliliter', abbreviation: 'ml' }, food: food('f1', 'Milch'), note: '' },
    { quantity: 2, unit: null, food: food('f2', 'Ei'), note: '' },
    { quantity: 1, unit: null, food: food('f3', 'Vanilleschote'), note: '' },
  ],
};

function answer(req, body) {
  const path = req.url.split('?')[0].replace(/^\/api/, '');
  calls.push(`${req.method} ${path}`);
  if (path === '/app/about') return { version: 'v3.29.0' };
  if (req.headers.authorization !== 'Bearer geheim') return null;
  if (path === '/users/self') return { householdSlug: 'zuhause', household: 'Zuhause', groupSlug: 'home' };
  if (path === '/recipes') return { items: [RECIPE], total: 1, page: 1, total_pages: 1 };
  if (path === '/recipes/pfannkuchen') return RECIPE;
  if (path === '/recipes/pfannkuchen/last-made') return body;
  if (path === '/households/mealplans') {
    return { items: [{ id: 1, date: '2026-01-02', entryType: 'dinner', recipe: { slug: 'pfannkuchen', name: 'Pfannkuchen' } }] };
  }
  return { items: [], total: 0, page: 1, total_pages: 1 };
}

async function api(method, path, body) {
  const response = await fetch(`${base}/api${path}`, {
    method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body && JSON.stringify(body),
  });
  const text = await response.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* YAML */ }
  return { status: response.status, body: data };
}

const listen = (target) => new Promise((resolve) => {
  target.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${target.address().port}`));
});

async function product(input) {
  const { body } = await api('POST', '/products', { unit: 'Stk', default_location_id: 1, ...input });
  return body.id;
}
const total = async (id) => (await api('GET', `/products/${id}`)).body.total_quantity;

before(async () => {
  db();
  seedDefaults();
  server = createServer(createApp());
  base = await listen(server);
  fake = createServer((req, res) => {
    let raw = '';
    req.on('data', (part) => { raw += part; });
    req.on('end', () => {
      const result = answer(req, raw ? JSON.parse(raw) : null);
      res.writeHead(result ? 200 : 401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result ?? { detail: 'nein' }));
    });
  });
  mealieUrl = await listen(fake);
});

after(() => {
  server?.close();
  fake?.close();
  closeDatabase();
  rmSync(workDir, { recursive: true, force: true });
});

describe('Rückgängig', () => {
  it('stellt den Bestand samt Verlauf wieder her und wirkt nur einmal', async () => {
    const id = await product({ name: 'Quark' });
    await api('POST', '/stock/purchase', { product_id: id, quantity: 3, best_before: '2027-01-01' });
    const { body } = await api('POST', '/stock/consume', { product_id: id, quantity: 2 });
    assert.equal(await total(id), 1);

    assert.equal((await api('POST', `/undo/${body.undo.token}`)).status, 200);
    const after = (await api('GET', `/products/${id}`)).body;
    assert.equal(after.total_quantity, 3);
    assert.equal(after.movements.filter((row) => row.type === 'consume').length, 0);
    assert.equal((await api('POST', `/undo/${body.undo.token}`)).status, 404);
  });

  it('weigert sich, wenn seither weitergebucht wurde', async () => {
    const id = await product({ name: 'Senf' });
    const { body } = await api('POST', '/stock/purchase', { product_id: id, quantity: 2 });
    await api('POST', '/stock/consume', { product_id: id, quantity: 1 });
    assert.equal((await api('POST', `/undo/${body.undo.token}`)).status, 409);
    assert.equal(await total(id), 1);
  });
});

describe('Packung öffnen', () => {
  it('trennt eine Packung ab und verkürzt nur deren Haltbarkeit', async () => {
    const id = await product({ name: 'Sahne', after_opening_days: 3 });
    const { body } = await api('POST', '/stock/purchase', { product_id: id, quantity: 3, best_before: '2099-01-01' });
    const opened = (await api('POST', `/stock/batches/${body.batch.id}/open`)).body;
    assert.equal(opened.batch.quantity, 1);
    assert.ok(opened.batch.best_before < '2099-01-01');

    const { batches } = (await api('GET', `/products/${id}`)).body;
    assert.deepEqual(batches.map((row) => [row.quantity, row.opened]).sort(), [[1, true], [2, false]]);
  });

  it('verlängert ein nahes MHD nicht', async () => {
    const id = await product({ name: 'Schmand', after_opening_days: 30 });
    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const { body } = await api('POST', '/stock/purchase', { product_id: id, quantity: 1, best_before: soon });
    assert.equal((await api('POST', `/stock/batches/${body.batch.id}/open`)).body.batch.best_before, soon);
  });
});

it('schlägt einen Mindestbestand erst bei genug Verlauf vor', () => {
  const row = { id: 1, name: 'Milch', unit: 'l', min_stock: 1, package_size: null, bookings: 12, used: 12, days: 28 };
  assert.equal(suggestMinStock(row).suggested, 3);
  assert.equal(suggestMinStock({ ...row, bookings: 2 }), null);
  assert.equal(suggestMinStock({ ...row, days: 10 }), null);
  assert.equal(suggestMinStock({ ...row, min_stock: 3 }), null);
});

describe('Zutaten zuordnen', () => {
  it('unterscheidet sicher, unsicher und falsch', () => {
    assert.ok(matchLevel('Milch', 'Vollmilch 3,5 %') >= 2);
    assert.ok(matchLevel('Eier', 'Ei') >= 2);
    assert.ok(matchLevel('Butter', 'Buttermilch') < 2);
    assert.ok(matchLevel('Milch', 'Milchreis') < 2);
    assert.equal(matchLevel('Zucker', 'Essig'), 0);
  });

  it('rechnet Einheiten um', () => {
    assert.equal(toProductUnit(500, 'ml', { unit: 'l' }, 'Milch').quantity, 0.5);
    assert.equal(toProductUnit(800, 'g', { unit: 'Dose', content_amount: 400, content_unit: 'g' }, 'Tomaten').quantity, 2);
    assert.equal(toProductUnit(800, 'g', { unit: 'Dose' }, 'Tomaten').quantity, null);
  });
});

describe('Mealie', () => {
  let milk;
  let eggs;

  it('ist ohne Einrichtung aus', async () => {
    assert.equal((await api('GET', '/mealie/recipes')).status, 400);
  });

  it('weist ein falsches Token ab und verrät das richtige nie', async () => {
    assert.notEqual((await api('PUT', '/mealie/config', { url: mealieUrl, token: 'falsch', enabled: true })).status, 200);
    const ok = await api('PUT', '/mealie/config', { url: mealieUrl, token: 'geheim', enabled: true, sync: false });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.connection.recipes, 1);
    for (const path of ['/mealie/config', '/settings', '/backup/export']) {
      assert.ok(!JSON.stringify((await api('GET', path)).body).includes('geheim'), path);
    }
  });

  it('gleicht Rezepte mit dem Bestand ab', async () => {
    milk = await product({ name: 'Vollmilch 3,5 %', unit: 'l' });
    eggs = await product({ name: 'Eier' });
    await api('POST', '/stock/purchase', { product_id: milk, quantity: 1, best_before: '2027-01-01' });
    await api('POST', '/stock/purchase', { product_id: eggs, quantity: 3 });

    const [recipe] = (await api('GET', '/mealie/recipes')).body;
    assert.deepEqual([recipe.ready, recipe.total, recipe.missing], [2, 3, ['Vanilleschote']]);

    const doubled = (await api('GET', '/mealie/recipes/pfannkuchen?servings=4')).body.ingredients;
    assert.deepEqual(doubled.map((row) => [row.state, row.book]), [['have', 1], ['short', 3], ['missing', 0]]);
  });

  it('bucht Gekochtes aus und nimmt es als Ganzes zurück', async () => {
    const { body } = await api('POST', '/mealie/recipes/pfannkuchen/cooked', {
      name: 'Pfannkuchen', items: [{ product_id: milk, quantity: 0.5 }, { product_id: eggs, quantity: 2 }],
    });
    assert.deepEqual([body.booked, body.marked, await total(milk), await total(eggs)], [2, true, 0.5, 1]);
    await api('POST', `/undo/${body.undo.token}`);
    assert.deepEqual([await total(milk), await total(eggs)], [1, 3]);
  });

  it('setzt aus dem Wochenplan nur Fehlendes auf die Liste, und nur einmal', async () => {
    const { ingredients } = (await api('GET', '/mealie/plan')).body;
    const missing = ingredients.filter((row) => row.state === 'missing').map((row) => row.id);
    assert.equal(missing.length, 1);
    assert.equal((await api('POST', '/mealie/plan/shopping', { ids: missing })).body.added, 1);
    assert.equal((await api('POST', '/mealie/plan/shopping', { ids: missing })).body.added, 0);
    assert.ok((await api('GET', '/shopping')).body.some((row) => row.name.includes('Vanilleschote')));
  });

  it('merkt sich eine Zuordnung', async () => {
    await api('PUT', '/mealie/links', { key: 'f:f3', name: 'Vanilleschote', mode: 'always' });
    const rows = (await api('GET', '/mealie/recipes/pfannkuchen')).body.ingredients;
    assert.equal(rows[2].state, 'always');
  });

  it('vergisst beim Trennen das Token', async () => {
    await api('DELETE', '/mealie/config');
    assert.equal(db().prepare('SELECT COUNT(*) AS n FROM secrets').get().n, 0);
    assert.equal((await api('GET', '/mealie/recipes')).status, 400);
  });
});

it('führt einen von Hand notierten Artikel nicht doppelt', async () => {
  const id = await product({ name: 'Margarine', min_stock: 2 });
  await api('PATCH', `/products/${id}`, { min_stock: 0 });
  await api('POST', '/shopping', { product_id: id, quantity: 1 });
  await api('PATCH', `/products/${id}`, { min_stock: 2 });
  assert.equal((await api('GET', '/shopping')).body.filter((row) => row.product_id === id).length, 1);
});

describe('Home Assistant', () => {
  it('antwortet nur, wenn es eingeschaltet ist', async () => {
    assert.equal((await api('GET', '/ha/state')).status, 404);
    await api('PUT', '/settings', { features: { home_assistant: true } });
    assert.equal((await api('GET', '/ha/state')).status, 200);
  });

  it('lässt nichts Fremdes in die Paketdatei', async () => {
    const evil = { notify: 'notify.x\nshell_command:' };
    assert.equal((await api('PUT', '/settings', { home_assistant: evil })).status, 400);
    assert.equal((await api('GET', `/ha/package?origin=${encodeURIComponent('http://x"\n')}`)).status, 400);
    const { body } = await api('GET', '/ha/package?origin=https://192.168.2.229:4000');
    assert.match(body, /resource: "https:\/\/192\.168\.2\.229:4000\/api\/ha\/state"/);
  });

  it('bucht bei „leer“ eine Packung, bei „alle“ den Rest', async () => {
    const id = await product({ name: 'Cornflakes' });
    await api('POST', '/stock/purchase', { product_id: id, quantity: 4 });
    await api('POST', '/ha/leer', { name: 'Cornflakes' });
    assert.equal(await total(id), 3);
    await api('POST', '/ha/leer', { name: 'die Cornflakes', alles: true });
    assert.equal(await total(id), 0);
    assert.match((await api('POST', '/ha/leer', { name: 'Kaviar' })).body.text, /kenne ich nicht/);
  });
});
