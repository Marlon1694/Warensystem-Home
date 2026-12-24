import { Router } from 'express';
import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { bookConsumption, round3 } from '../lib/domain.js';
import { requireRow } from '../lib/repository.js';
import { undoable } from '../lib/undo.js';
import { optionalDate, optionalNumber, parseId, requireEnum, requireNumber, requireText } from '../lib/validate.js';
import * as mealie from '../integrations/mealie.js';
import { checkForeign, foreignItems, syncShopping } from '../integrations/mealie-shopping.js';

export const mealieRouter = Router();

mealieRouter.get('/config', (req, res) => res.json(mealie.publicConfig()));

/** Speichern prüft die Verbindung gleich mit: ein Tippfehler fällt sofort auf. */
mealieRouter.put('/config', async (req, res) => {
  const { url, token, list, sync, enabled } = req.body ?? {};
  mealie.saveConfig({ url, token, list, sync, enabled });
  if (!mealie.mealieConfig().token) {
    throw HttpError.badRequest('Bitte das API-Token eintragen. Nach einer neuen Adresse ist es erneut nötig.');
  }
  const connection = await mealie.checkConnection();
  void syncShopping();
  res.json({ ...mealie.publicConfig(), connection });
});

mealieRouter.delete('/config', (req, res) => res.json(mealie.forgetConnection()));

mealieRouter.use((req, res, next) => {
  if (!mealie.mealieConfig().enabled) throw HttpError.badRequest('Mealie ist nicht eingerichtet');
  next();
});

mealieRouter.get('/status', async (req, res) => res.json(await mealie.checkConnection()));
mealieRouter.get('/recipes', async (req, res) => res.json(await mealie.cookable()));

mealieRouter.get('/recipes/:slug', async (req, res) => {
  res.json(await mealie.recipeForCooking(req.params.slug, optionalNumber(req.query, 'servings', { min: 0.5, max: 100 })));
});

mealieRouter.get('/images/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw HttpError.badRequest('Ungültige Rezept-ID');
  const image = await mealie.recipeImage(req.params.id);
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.send(image);
});

/** Gekocht: bucht die bestätigten Mengen aus. */
mealieRouter.post('/recipes/:slug/cooked', async (req, res) => {
  const name = requireText(req.body, 'name', { max: 200 });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];

  // Zwei Zutaten können denselben Artikel meinen.
  const amounts = new Map();
  for (const item of items) {
    const id = parseId(item.product_id, 'product_id');
    const quantity = requireNumber(item, 'quantity', { min: 0 });
    if (quantity > 0) amounts.set(id, round3((amounts.get(id) ?? 0) + quantity));
  }

  const result = undoable(`Gekocht: ${name}`, [...amounts.keys()], () => {
    for (const [id, quantity] of amounts) {
      const product = requireRow('products', id, 'Artikel');
      bookConsumption({ product, quantity, type: 'consume', note: `Gekocht: ${name}` });
    }
    return { booked: amounts.size };
  });
  res.json({ ...result, marked: await mealie.markCooked(req.params.slug) });
});

function range(source) {
  const start = optionalDate(source, 'start') ?? new Date().toISOString().slice(0, 10);
  const days = optionalNumber(source, 'days', { min: 1, max: 31 }) ?? 7;
  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + Math.floor(days) - 1);
  return [start, end.toISOString().slice(0, 10)];
}

mealieRouter.get('/plan', async (req, res) => res.json(await mealie.plan(...range(req.query))));

mealieRouter.post('/plan/shopping', async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  if (ids.length === 0) throw HttpError.badRequest('Keine Zutat ausgewählt');
  res.json(await mealie.addMissing(...range(req.body), ids));
});

/** Merkt sich, welcher Artikel zu einer Zutat gehört. */
mealieRouter.put('/links', (req, res) => {
  const key = requireText(req.body, 'key', { max: 300 });
  if (!/^[fn]:/.test(key)) throw HttpError.badRequest('Ungültige Zutat');
  const name = requireText(req.body, 'name', { max: 200 });
  const mode = requireEnum(req.body, 'mode', ['product', 'always', 'none', 'auto']);

  if (mode === 'auto') {
    db().prepare('DELETE FROM food_links WHERE food_key = ?').run(key);
    return res.json({ key, mode });
  }
  const productId = mode === 'product' ? parseId(req.body?.product_id, 'product_id') : null;
  if (productId) requireRow('products', productId, 'Artikel');
  db().prepare(`INSERT INTO food_links (food_key, food_name, mode, product_id) VALUES (?, ?, ?, ?)
    ON CONFLICT(food_key) DO UPDATE SET food_name = excluded.food_name, mode = excluded.mode, product_id = excluded.product_id`)
    .run(key, name, mode, productId);
  return res.json({ key, mode, product_id: productId });
});

mealieRouter.get('/shopping', async (req, res) => res.json(await foreignItems()));
mealieRouter.post('/shopping/sync', async (req, res) => {
  await syncShopping();
  res.json(await foreignItems());
});
mealieRouter.patch('/shopping/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) throw HttpError.badRequest('Ungültiger Eintrag');
  await checkForeign(req.params.id, req.body?.done === true);
  res.json({ id: req.params.id, done: req.body?.done === true });
});
