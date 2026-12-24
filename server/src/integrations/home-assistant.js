import { db } from '../db/index.js';
import { HttpError } from '../lib/http.js';
import { bookConsumption, listExpiring, listProductsWithStock, round3, syncAutoShoppingItem } from '../lib/domain.js';
import { insertRow } from '../lib/repository.js';
import { undoable } from '../lib/undo.js';
import { findSpoken } from '../lib/kitchen.js';
import { buildPackage, HA_DEFAULTS } from '../lib/ha-package.js';
import { cookable, mealieConfig } from './mealie.js';

/**
 * Home Assistant fragt das Warensystem ab, nicht umgekehrt. Dadurch braucht
 * das Warensystem keinen Zugang zum Smart Home, und in Home Assistant genügt
 * eine Paketdatei, die hier fertig ausgefüllt erzeugt wird.
 */

/** Alles hier landet in einer YAML-Datei – deshalb eng geprüft statt maskiert. */
export function parseHomeAssistant(value) {
  let raw = value;
  if (typeof value === 'string') {
    try { raw = JSON.parse(value); } catch { throw HttpError.badRequest('Kein gültiges JSON'); }
  }
  const input = { ...HA_DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
  const limit = Number(input.freezer_limit);

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.push_time)) throw HttpError.badRequest('Uhrzeit im Format 08:00 angeben');
  if (!/^notify\.[a-z0-9_]+$/.test(input.notify)) {
    throw HttpError.badRequest('Der Dienst muss so aussehen: notify.mobile_app_iphone');
  }
  if (!/^sensor\.[a-z0-9_]+$/.test(input.freezer_sensor)) {
    throw HttpError.badRequest('Der Sensor muss so aussehen: sensor.gefrierfach_temperatur');
  }
  if (!Number.isFinite(limit) || limit < -40 || limit > 20) throw HttpError.badRequest('Temperatur zwischen -40 und 20 angeben');

  return JSON.stringify({
    push: Boolean(input.push),
    push_time: input.push_time,
    notify: input.notify,
    freezer: Boolean(input.freezer),
    freezer_sensor: input.freezer_sensor,
    freezer_limit: limit,
    voice: Boolean(input.voice),
  });
}

function haConfig() {
  const saved = db().prepare("SELECT value FROM settings WHERE key = 'home_assistant'").get()?.value;
  return { ...HA_DEFAULTS, ...(saved ? JSON.parse(saved) : {}) };
}

/* Texte -------------------------------------------------------------------- */

const amount = (quantity, unit) => `${String(round3(quantity)).replace('.', ',')} ${unit}`;

function when(days) {
  if (days < -1) return `seit ${-days} Tagen abgelaufen`;
  if (days === -1) return 'seit gestern abgelaufen';
  if (days === 0) return 'läuft heute ab';
  if (days === 1) return 'läuft morgen ab';
  return `noch ${days} Tage`;
}

function shorten(parts, limit) {
  const shown = parts.slice(0, limit);
  const rest = parts.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ` und ${rest} weitere` : '');
}

/** Rezeptvorschlag nur, wenn Mealie zügig antwortet – die Sensoren warten nicht. */
async function suggestion() {
  if (!mealieConfig().enabled) return null;
  const late = new Promise((resolve) => { setTimeout(() => resolve(null), 4_000).unref(); });
  const recipes = await Promise.race([cookable().catch(() => null), late]);
  return recipes?.find((row) => row.uses_expiring.length > 0 && row.ready / row.total >= 0.6) ?? null;
}

export async function haState() {
  const warn = Number(db().prepare("SELECT value FROM settings WHERE key = 'expiry_warn_days'").get()?.value ?? 5);
  const expiring = listExpiring(warn);
  const products = listProductsWithStock();
  const shopping = db().prepare('SELECT name FROM shopping_items WHERE done = 0 ORDER BY name').all().map((row) => row.name);
  const frozen = db().prepare(`
    SELECT p.name, SUM(s.quantity) AS quantity, s.unit
    FROM stock_items s JOIN products p ON p.id = s.product_id JOIN locations l ON l.id = s.location_id
    WHERE l.kind = 'freezer' AND s.quantity > 0 GROUP BY p.id ORDER BY p.name COLLATE NOCASE
  `).all();

  // Gemeldet wird nur, was heute zählt: Abgelaufenes und die nächsten zwei Tage.
  const urgent = expiring.filter((row) => row.days_left <= 2);
  const recipe = urgent.length > 0 ? await suggestion() : null;
  const lines = shorten(urgent.map((row) => `${row.product_name} (${when(row.days_left)})`), 5);

  return {
    expired: expiring.filter((row) => row.days_left < 0).length,
    expiring_soon: expiring.filter((row) => row.days_left >= 0).length,
    below_min_stock: products.filter((row) => row.below_min_stock).length,
    shopping_open: shopping.length,
    products_in_stock: products.filter((row) => row.total_quantity > 0).length,
    urgent: urgent.length,
    push_text: urgent.length === 0 ? '' : `${lines}.${recipe ? ` Dazu passt: ${recipe.name}.` : ''}`,
    recipe: recipe?.name ?? '',
    freezer_text: frozen.length === 0
      ? 'Im Gefrierfach ist nichts erfasst.'
      : `Darin liegt: ${shorten(frozen.map((row) => `${amount(row.quantity, row.unit)} ${row.name}`), 12)}.`,
    expiring: expiring.slice(0, 15).map((row) => ({
      name: row.product_name,
      menge: amount(row.quantity, row.unit),
      ort: row.location_name,
      mhd: row.best_before,
      tage: row.days_left,
    })),
    shopping: shopping.slice(0, 30),
  };
}

/* Sprache ------------------------------------------------------------------ */

function resolveSpoken(name) {
  const found = findSpoken(name, listProductsWithStock());
  if (found.product) return { product: found.product };
  if (found.options.length === 0) return { text: `${name} kenne ich nicht.` };
  return { text: `Das ist nicht eindeutig. Meinst du ${found.options.slice(0, 3).map((row) => row.name).join(' oder ')}?` };
}

/**
 * "Milch ist leer" bucht eine Packung aus, Angebrochenes zuerst.
 * "Milch ist alle" heißt: es ist nichts mehr da.
 */
export function spokenEmpty(name, everything = false) {
  const { product, text } = resolveSpoken(name);
  if (!product) return { booked: false, text };

  const batch = db().prepare(`SELECT * FROM stock_items WHERE product_id = ? AND quantity > 0
    ORDER BY opened DESC, (best_before IS NULL), best_before, id LIMIT 1`).get(product.id);

  const label = `${product.name} als leer gemeldet`;
  const result = undoable(label, [product.id], () => {
    let booked = null;
    if (batch && everything) {
      booked = product.total_quantity;
      bookConsumption({ product, quantity: booked, type: 'consume', note: 'Per Sprache' });
    } else if (batch) {
      const one = product.package_size ?? (['g', 'kg', 'ml'].includes(product.unit) ? batch.quantity : 1);
      const quantity = batch.opened ? batch.quantity : Math.min(one, batch.quantity);
      bookConsumption({ product, quantity, stockItemId: batch.id, type: 'consume', note: 'Per Sprache' });
      booked = quantity;
    }
    syncAutoShoppingItem(product.id);
    const rest = round3(product.total_quantity - (booked ?? 0));
    let listed = db().prepare('SELECT id FROM shopping_items WHERE product_id = ? AND done = 0').get(product.id);
    if (rest <= 0 && !listed) {
      db().prepare('DELETE FROM shopping_items WHERE product_id = ?').run(product.id);
      listed = insertRow('shopping_items', {
        product_id: product.id, name: product.name, quantity: product.package_size ?? 1, unit: product.unit,
      });
    }
    return { booked, rest, listed: Boolean(listed) };
  });

  const parts = [result.booked === null
    ? `${product.name} war schon nicht mehr im Bestand.`
    : `${amount(result.booked, product.unit)} ${product.name} ausgebucht.`];
  if (result.rest > 0) parts.push(`Noch ${amount(result.rest, product.unit)} da.`);
  if (result.listed) parts.push('Steht auf der Einkaufsliste.');
  return { booked: result.booked !== null, text: parts.join(' '), undo: result.undo };
}

/** "Haben wir noch Milch?" */
export function spokenStock(name) {
  const { product, text } = resolveSpoken(name);
  if (!product) return { text };
  if (product.total_quantity <= 0) return { text: `Nein, ${product.name} ist nicht mehr da.` };

  const places = db().prepare(`SELECT DISTINCT l.name FROM stock_items s JOIN locations l ON l.id = s.location_id
    WHERE s.product_id = ? AND s.quantity > 0`).all(product.id).map((row) => row.name);
  const days = product.next_best_before
    ? Math.round((Date.parse(product.next_best_before) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000)
    : null;
  const note = days === null || days > 7 ? '' : ` Haltbarkeit: ${when(days)}.`;
  return { text: `Ja, ${amount(product.total_quantity, product.unit)} ${product.name}. Ort: ${places.join(', ')}.${note}` };
}

export const haPackage = (origin) => buildPackage(origin, haConfig());
