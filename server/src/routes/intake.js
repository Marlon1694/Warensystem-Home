import { Router } from 'express';
import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { UNITS, bookPurchase, listProductsWithStock } from '../lib/domain.js';
import { insertRow, requireRow, updateRow } from '../lib/repository.js';
import { undoable } from '../lib/undo.js';
import { MAX_ITEMS, assign, content, parseOrder, sourceKey, usefulLines } from '../lib/order-text.js';
import { parseReceipt, receiptDate } from '../lib/receipt-text.js';
import { optionalBoolean, optionalDate, optionalEnum, optionalInteger, optionalNumber, optionalText, requireNumber, requireText } from '../lib/validate.js';
import { forgetGemini, geminiConfig, recognize, saveGemini } from '../integrations/gemini.js';
import { lookupOpenFoodFacts } from './barcode.js';
import { normalizeBarcode } from './products.js';

/** Mehrere Artikel auf einmal: erkennen, prüfen lassen, gesammelt einlagern. */
export const intakeRouter = Router();

const MAX_PHOTOS = 8;

const withProducts = (items) => {
  const products = listProductsWithStock();
  const known = new Map(db().prepare('SELECT name, product_id FROM known_names').all().map((row) => [row.name, row.product_id]));
  const skipped = new Set(db().prepare('SELECT name FROM skipped_names').all().map((row) => row.name));
  return {
    items: items.map((raw) => {
      const item = assign(raw, products, known);
      return skipped.has(sourceKey(item.source)) ? { ...item, skip: true } : item;
    }),
  };
};

function readOrder(body) {
  const text = requireText(body, 'text', { max: 60_000 });
  return text;
}

intakeRouter.post('/text', (req, res) => res.json(withProducts(parseOrder(readOrder(req.body)))));

/** Der Text kommt aus der Zeichenerkennung auf dem Handy. */
intakeRouter.post('/receipt', (req, res) => {
  const text = readOrder(req.body);
  const { items, check } = parseReceipt(text);
  res.json({ ...withProducts(items), check, bought: receiptDate(text) });
});

intakeRouter.post('/codes', async (req, res) => {
  const seen = Array.isArray(req.body?.codes) ? req.body.codes.slice(0, MAX_ITEMS) : [];
  const products = listProductsWithStock({ includeArchived: true });
  const items = await Promise.all(seen.map(async (entry) => {
    const barcode = normalizeBarcode(entry?.code);
    const quantity = Math.min(99, Math.max(1, Math.round(Number(entry?.count)) || 1));
    const base = { name: '', brand: null, barcode, quantity, unit: 'Stk', content_amount: null, content_unit: null, best_before: null, price: null, category: null, storage: null };
    const product = products.find((row) => row.barcode === barcode);
    if (product) {
      return { ...base, name: product.name, product_id: product.id, sure: true, unit: product.unit, quantity: quantity * (product.package_size ?? 1) };
    }
    const found = await lookupOpenFoodFacts(barcode);
    const size = /^\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\s*$/i.exec(found?.package_text ?? '');
    const named = { ...base, name: found?.name ?? '', brand: found?.brand ?? null, ...(size ? content(Number(size[1].replace(',', '.')), size[2]) : {}) };
    // Der Barcode ist neu: ein gleichnamiger Artikel wird nur vorgeschlagen.
    const match = named.name ? assign(named, products.filter((row) => !row.archived)) : {};
    const maybe = match.product_id ?? match.maybe_id ?? null;
    return { ...named, product_id: null, maybe_id: maybe, maybe_quantity: match.product_id ? match.quantity : match.maybe_quantity, sure: !maybe };
  }));
  res.json({ items });
});

/* Gemini, nur auf ausdrücklichen Wunsch ------------------------------------- */

intakeRouter.get('/ai', (req, res) => res.json(geminiConfig()));
intakeRouter.put('/ai', async (req, res) => res.json(await saveGemini(req.body ?? {})));
intakeRouter.delete('/ai', (req, res) => res.json(forgetGemini()));

const daysFromAi = (raw) => Object.fromEntries(['fridge', 'freezer', 'pantry'].map((place) => {
  const days = Math.round(Number(raw?.[`${place}_days`]));
  return [place, days > 0 && days <= 1500 ? days : null];
}));

/** Der Antwort einer KI wird nicht mehr geglaubt als einer Eingabe von Hand. */
function fromAi(raw, unnamed = []) {
  const name = String(raw?.name ?? '').trim().slice(0, 160);
  if (!name) return [];
  const size = content(raw.package_amount, raw.package_unit);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.best_before ?? '') && !Number.isNaN(Date.parse(raw.best_before)) ? raw.best_before : null;
  return [{
    name,
    brand: String(raw.brand ?? '').trim().slice(0, 120) || null,
    barcode: unnamed.includes(raw.barcode) ? raw.barcode : null,
    quantity: Math.min(99, Math.max(1, Math.round(Number(raw.count)) || 1)),
    unit: size.content_amount ? 'Pck' : 'Stk',
    ...size,
    best_before: date,
    price: Number(raw.price) > 0 ? Number(raw.price) : null,
    category: String(raw.category ?? '') || null,
    storage: ['fridge', 'freezer', 'pantry'].includes(raw.storage) ? raw.storage : null,
    source: String(raw.source ?? '').trim().slice(0, 160) || name,
    days: daysFromAi(raw),
  }];
}

function readImages(req) {
  const images = Array.isArray(req.body?.images) ? req.body.images : [];
  if (images.length === 0 || images.length > MAX_PHOTOS) throw HttpError.badRequest(`Bitte 1 bis ${MAX_PHOTOS} Fotos auswählen`);
  for (const image of images) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image?.type) || !/^[A-Za-z0-9+/]+=*$/.test(image?.data ?? '')) {
      throw HttpError.badRequest('Das Foto ließ sich nicht lesen');
    }
  }
  return images;
}

/** Haltbarkeit für Artikel, die die eingebaute Tabelle nicht kennt. */
intakeRouter.post('/ai/days', async (req, res) => {
  const names = (Array.isArray(req.body?.names) ? req.body.names : []).slice(0, MAX_ITEMS).map((name) => String(name).slice(0, 160).replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (names.length === 0) return res.json({ days: {} });
  const found = await recognize('days', { text: names.join('\n') });
  return res.json({ days: Object.fromEntries(found.items.filter((row) => names.includes(row?.source)).map((row) => [row.source, daysFromAi(row)])) });
});

intakeRouter.post('/ai/photos', async (req, res) => {
  const images = readImages(req);
  const known = Array.isArray(req.body.known) ? req.body.known.slice(0, MAX_ITEMS).map((name) => String(name).slice(0, 160)) : [];
  const unnamed = Array.isArray(req.body.unnamed) ? req.body.unnamed.slice(0, MAX_ITEMS).map(normalizeBarcode).filter(Boolean) : [];
  const found = await recognize('photos', { images, known, unnamed, categories: categoryNames() });
  const date = String(found.purchase_date ?? '').split('-').reverse().join('.');
  res.json({ ...withProducts(found.items.slice(0, MAX_ITEMS).flatMap((row) => fromAi(row, unnamed))), bought: receiptDate(date) });
});

intakeRouter.post('/ai/text', async (req, res) => {
  const order = usefulLines(readOrder(req.body)).filter(Boolean).join('\n');
  if (!order) return res.json({ items: [] });
  const found = await recognize('text', { text: order, categories: categoryNames() });
  return res.json(withProducts(found.items.slice(0, MAX_ITEMS).flatMap((row) => fromAi(row))));
});

const categoryNames = () => db().prepare('SELECT name FROM categories ORDER BY id').all().map((row) => row.name);

/* Einlagern ---------------------------------------------------------------- */

intakeRouter.post('/store', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const skipped = (Array.isArray(req.body?.skipped) ? req.body.skipped : []).slice(0, MAX_ITEMS).map(sourceKey).filter(Boolean);
  if (items.length === 0 && skipped.length === 0) throw HttpError.badRequest('Nichts zum Einlagern ausgewählt');
  if (items.length > MAX_ITEMS) throw HttpError.badRequest(`Höchstens ${MAX_ITEMS} Artikel auf einmal`);

  const remember = (handle) => {
    const insert = handle.prepare('INSERT OR IGNORE INTO skipped_names (name) VALUES (?)');
    for (const name of skipped) insert.run(name);
  };
  if (items.length === 0) {
    remember(db());
    res.status(201).json({ stored: 0, created: 0 });
    return;
  }

  const known = items.map((item) => optionalInteger(item, 'product_id', { min: 1 })).filter((id) => id !== null);
  const label = items.length === 1 ? '1 Artikel eingelagert' : `${items.length} Artikel eingelagert`;

  // Alles oder nichts: ein Fehler in Zeile 7 lässt keine sechs halben Buchungen zurück.
  const result = undoable(label, known, (handle, created) => {
    const fresh = new Map();
    items.forEach((item, index) => {
      try {
        storeOne(handle, item, fresh, created);
      } catch (error) {
        if (error instanceof HttpError) error.message = `${item?.name || `Zeile ${index + 1}`}: ${error.message}`;
        throw error;
      }
    });
    remember(handle);
    return { stored: items.length, created: created.length };
  });
  res.status(201).json(result);
});

function storeOne(handle, item, fresh, created) {
  const barcode = normalizeBarcode(item.barcode);
  const location = optionalInteger(item, 'location_id', { min: 1 });
  let product;

  if (item.product_id) {
    product = requireRow('products', item.product_id, 'Artikel');
    // Beim nächsten Mal wird er am Barcode erkannt.
    if (barcode && !product.barcode && !handle.prepare('SELECT 1 FROM products WHERE barcode = ?').get(barcode)) {
      updateRow('products', product.id, { barcode });
    }
  } else {
    const name = requireText(item, 'name', { max: 160 });
    const unit = optionalEnum(item, 'unit', UNITS, 'Stk');
    // Zweimal derselbe neue Artikel in einer Lieferung ist ein Artikel.
    const key = barcode ?? `${name.toLowerCase()}|${unit}`;
    product = fresh.get(key);
    if (!product) {
      const category = optionalInteger(item, 'category_id', { min: 1 });
      if (category) requireRow('categories', category, 'Warengruppe');
      if (location) requireRow('locations', location, 'Lagerort');
      const amount = optionalNumber(item, 'content_amount', { min: 0.001 });
      const contentUnit = optionalEnum(item, 'content_unit', ['g', 'ml', 'Stk']);
      product = insertRow('products', {
        name, unit, barcode, category_id: category, default_location_id: location, min_stock: 0,
        brand: optionalText(item, 'brand', { max: 120 }),
        content_amount: contentUnit ? amount : null,
        content_unit: amount ? contentUnit : null,
      });
      fresh.set(key, product);
      created.push(product.id);
    }
  }

  bookPurchase({
    product,
    locationId: location,
    quantity: requireNumber(item, 'quantity', { min: 0.001 }),
    bestBefore: optionalDate(item, 'best_before'),
    estimated: optionalBoolean(item, 'best_before_estimated') === 1,
    price: optionalNumber(item, 'price', { min: 0 }),
    note: null,
    opened: false,
  });
  const source = sourceKey(item.source);
  // Diesmal eingelagert: dann beim nächsten Bon auch.
  if (source) handle.prepare('DELETE FROM skipped_names WHERE name = ?').run(source);
  if (source && source !== sourceKey(product.name)) {
    handle.prepare(`INSERT INTO known_names (name, product_id) VALUES (?, ?)
      ON CONFLICT(name) DO UPDATE SET product_id = excluded.product_id`).run(source, product.id);
  }
  // Gekauft ist gekauft – der Eintrag auf der Liste hat sich damit erledigt.
  handle.prepare("DELETE FROM shopping_items WHERE product_id = ? AND (done = 1 OR source = 'manual')").run(product.id);
}
