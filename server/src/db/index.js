import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const here = dirname(fileURLToPath(import.meta.url));

/** Tabellen, deren Änderungen für einen späteren Sync protokolliert werden. */
const TRACKED_TABLES = [
  'locations',
  'categories',
  'products',
  'stock_items',
  'movements',
  'shopping_items',
];

/**
 * Trigger, die jede Änderung nach change_log schreiben. Als SQL erzeugt statt
 * von Hand geschrieben, damit alle Tabellen garantiert gleich behandelt werden.
 *
 * Die Trigger schreiben bewusst kein updated_at: eine UPDATE-Anweisung im
 * Trigger-Rumpf würde je nach PRAGMA recursive_triggers erneut protokolliert.
 * updated_at setzen stattdessen die Schreib-Helfer in lib/repository.js.
 */
function changeTrackingSql() {
  return TRACKED_TABLES.flatMap((table) => [
    `DROP TRIGGER IF EXISTS trg_${table}_insert;`,
    `CREATE TRIGGER trg_${table}_insert AFTER INSERT ON ${table} BEGIN
       INSERT INTO change_log (entity, entity_id, op) VALUES ('${table}', NEW.id, 'insert');
     END;`,
    `DROP TRIGGER IF EXISTS trg_${table}_update;`,
    `CREATE TRIGGER trg_${table}_update AFTER UPDATE ON ${table} BEGIN
       INSERT INTO change_log (entity, entity_id, op) VALUES ('${table}', NEW.id, 'update');
     END;`,
    `DROP TRIGGER IF EXISTS trg_${table}_delete;`,
    `CREATE TRIGGER trg_${table}_delete AFTER DELETE ON ${table} BEGIN
       INSERT INTO change_log (entity, entity_id, op) VALUES ('${table}', OLD.id, 'delete');
     END;`,
  ]).join('\n');
}

/**
 * Migrationen laufen über PRAGMA user_version. Neue Schritte werden hinten
 * angehängt – bestehende dürfen nie verändert werden.
 */
const migrations = [
  {
    version: 1,
    name: 'Grundschema',
    up: (db) => db.exec(readFileSync(join(here, 'schema.sql'), 'utf8')),
  },
  {
    version: 2,
    name: 'Änderungsprotokoll per Trigger',
    up: (db) => db.exec(changeTrackingSql()),
  },
  {
    version: 3,
    name: 'Rückgängig, Haltbarkeit nach dem Öffnen, Anbindungen',
    up: (db) => db.exec(`
      -- Inhalt einer Einheit ("1 Stk = 250 g"), damit Rezeptmengen passen.
      ALTER TABLE products ADD COLUMN content_amount REAL;
      ALTER TABLE products ADD COLUMN content_unit TEXT;
      ALTER TABLE products ADD COLUMN after_opening_days INTEGER;

      -- Stand vor und nach den letzten Buchungen, siehe lib/undo.js.
      CREATE TABLE undo_log (
        token      TEXT PRIMARY KEY,
        label      TEXT NOT NULL,
        snapshot   TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
      );

      -- Bestätigte Zuordnung Rezeptzutat → Artikel.
      CREATE TABLE food_links (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        food_key   TEXT    NOT NULL UNIQUE,
        food_name  TEXT    NOT NULL,
        mode       TEXT    NOT NULL CHECK (mode IN ('product', 'always', 'none')),
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE
      );

      CREATE TABLE recipe_cache (
        slug       TEXT PRIMARY KEY,
        version    TEXT NOT NULL,
        data       TEXT NOT NULL,
        fetched_at INTEGER NOT NULL
      );

      -- Welcher Eintrag der eigenen Liste welchem in Mealie entspricht.
      -- Ohne Fremdschlüssel: ein gelöschter Eintrag muss noch abgeglichen werden.
      CREATE TABLE mealie_items (
        shopping_item_id INTEGER PRIMARY KEY,
        mealie_item_id   TEXT    NOT NULL,
        list_id          TEXT    NOT NULL,
        adopted          INTEGER NOT NULL DEFAULT 0,
        content          TEXT    NOT NULL,
        checked          INTEGER NOT NULL DEFAULT 0
      );

      -- Zugangsdaten. Getrennt von settings, damit sie weder über die API noch
      -- in Sicherungsdateien nach außen gelangen.
      CREATE TABLE secrets (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `),
  },
  {
    version: 4,
    name: 'Geschätzte Haltbarkeit, gemerkte Bon-Namen',
    up: (db) => db.exec(`
      -- 1: von der App geschätzt, nicht vom Etikett abgelesen.
      ALTER TABLE stock_items ADD COLUMN best_before_estimated INTEGER NOT NULL DEFAULT 0;

      -- "HAE.BRUST 600G" steht jedes Mal gleich auf dem Bon: einmal zuordnen genügt.
      CREATE TABLE known_names (
        name       TEXT PRIMARY KEY,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE
      );
    `),
  },
  {
    version: 5,
    name: 'Gemerkte Alltagsware',
    up: (db) => db.exec(`
      -- Steht auf dem Bon, wird aber nicht eingelagert.
      CREATE TABLE skipped_names (name TEXT PRIMARY KEY);
    `),
  },
];

let instance = null;

/** Öffnet die Datenbank und bringt sie auf den aktuellen Schemastand. */
export function openDatabase(file = config.databaseFile) {
  mkdirSync(dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  // WAL erlaubt gleichzeitige Leser, während ein Gerät schreibt – im Heimnetz
  // greifen mehrere Handys parallel zu.
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(db);
  return db;
}

function runMigrations(db) {
  const current = db.prepare('PRAGMA user_version').get().user_version ?? 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;

    db.exec('BEGIN');
    try {
      migration.up(db);
      db.exec(`PRAGMA user_version = ${migration.version}`);
      db.exec('COMMIT');
      console.log(`[db] Migration ${migration.version} angewendet: ${migration.name}`);
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(
        `Migration ${migration.version} (${migration.name}) fehlgeschlagen: ${error.message}`,
        { cause: error },
      );
    }
  }
}

/** Gemeinsame Datenbankverbindung des Servers. */
export function db() {
  if (!instance) instance = openDatabase();
  return instance;
}

/** Führt mehrere Schreibvorgänge als eine Einheit aus. */
export function transaction(fn) {
  const handle = db();
  handle.exec('BEGIN');
  try {
    const result = fn(handle);
    handle.exec('COMMIT');
    return result;
  } catch (error) {
    handle.exec('ROLLBACK');
    throw error;
  }
}

export function closeDatabase() {
  if (instance) {
    instance.close();
    instance = null;
  }
}
