import { randomBytes } from 'node:crypto';
import { db, transaction } from '../db/index.js';
import { HttpError } from './http.js';
import { syncAutoShoppingItem } from './domain.js';

/** So viele Buchungen lassen sich zurücknehmen; ältere fallen weg. */
const KEEP = 50;

const marks = (list) => list.map(() => '?').join(', ');

function rowsFor(table, column, ids) {
  if (ids.length === 0) return [];
  return db().prepare(`SELECT * FROM ${table} WHERE ${column} IN (${marks(ids)}) ORDER BY id`)
    .all(...ids).map((row) => ({ ...row }));
}

/** Nur was eine Buchung ausmacht – Zeitstempel ändern sich auch so. */
function fingerprint(rows) {
  return JSON.stringify(rows.map((row) =>
    [row.id, row.location_id, row.quantity, row.best_before, row.opened, row.price]));
}

function restore(table, row) {
  const keys = Object.keys(row);
  db().prepare(`INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${marks(keys)})`)
    .run(...keys.map((key) => row[key]));
}

/**
 * Führt eine Buchung aus und merkt sich den Stand davor. Betroffen sind immer
 * ganze Artikel: das ist überschaubar und deckt jede Buchungsart ab. Legt fn
 * neue Artikel an, trägt es ihre Nummern in die Liste ein, die es bekommt.
 */
export function undoable(label, productIds, fn, { shoppingIds = [] } = {}) {
  return transaction((handle) => {
    const products = [...new Set(productIds)];
    const stock = rowsFor('stock_items', 'product_id', products);
    const shopping = [
      ...rowsFor('shopping_items', 'product_id', products),
      ...rowsFor('shopping_items', 'id', shoppingIds).filter((row) => !products.includes(row.product_id)),
    ];
    const lastMovement = handle.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM movements').get().id;

    const created = [];
    const result = fn(handle, created);
    products.push(...created);

    const token = randomBytes(12).toString('hex');
    const snapshot = {
      products,
      created,
      stock,
      shopping,
      after: fingerprint(rowsFor('stock_items', 'product_id', products)),
      movements: rowsFor('movements', 'product_id', products)
        .filter((row) => row.id > lastMovement).map((row) => row.id),
    };
    handle.prepare('INSERT INTO undo_log (token, label, snapshot) VALUES (?, ?, ?)')
      .run(token, label, JSON.stringify(snapshot));
    handle.prepare(`DELETE FROM undo_log WHERE rowid NOT IN
      (SELECT rowid FROM undo_log ORDER BY rowid DESC LIMIT ${KEEP})`).run();

    return { ...result, undo: { token, label } };
  });
}

/** Nimmt eine Buchung zurück – aber nur, wenn seither nichts dazukam. */
export function undo(token) {
  const entry = db().prepare('SELECT * FROM undo_log WHERE token = ?').get(token);
  if (!entry) throw HttpError.notFound('Diese Buchung lässt sich nicht mehr zurücknehmen');
  const snapshot = JSON.parse(entry.snapshot);

  if (fingerprint(rowsFor('stock_items', 'product_id', snapshot.products)) !== snapshot.after) {
    throw HttpError.conflict('Der Bestand hat sich seither geändert. Bitte am Artikel korrigieren.');
  }

  return transaction((handle) => {
    if (snapshot.products.length > 0) {
      handle.prepare(`DELETE FROM stock_items WHERE product_id IN (${marks(snapshot.products)})`)
        .run(...snapshot.products);
    }
    for (const row of snapshot.stock) restore('stock_items', row);
    for (const id of snapshot.movements) handle.prepare('DELETE FROM movements WHERE id = ?').run(id);

    for (const row of snapshot.shopping) {
      restore('shopping_items', row);
      handle.prepare('UPDATE shopping_items SET done = ? WHERE id = ?').run(row.done, row.id);
    }
    for (const id of snapshot.products) syncAutoShoppingItem(id);
    // Eigens angelegte Artikel verschwinden wieder, solange nichts an ihnen hängt.
    for (const id of snapshot.created ?? []) {
      handle.prepare(`DELETE FROM products WHERE id = ?1
        AND NOT EXISTS (SELECT 1 FROM movements WHERE product_id = ?1)
        AND NOT EXISTS (SELECT 1 FROM shopping_items WHERE product_id = ?1)`).run(id);
    }

    handle.prepare('DELETE FROM undo_log WHERE token = ?').run(token);
    return { undone: entry.label };
  });
}
