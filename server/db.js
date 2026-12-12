import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DB_PATH = process.env.EASYFLOW_DB || path.join(__dirname, '..', 'data', 'easyflow.db');

// Every app data list that is stored in SQLite. Only these names are accepted by the API.
export const COLLECTIONS = [
  'salesOrders',
  'contacts',
  'products',
  'productCategories',
  'productSubCategories',
  'quotations',
  'invoices',
  'receipts',
  'deliveryNotes',
  'purchaseOrders',
  'accounts',
  'journals',
  'accountPayables',
  'stockMovements',
  'stockLocations',
  'printSettings',
  'companySettings',
  'users',
  'currencies',
  'activityLog',
  'virtualJournalEnabled',
  'creditDebitNotes',
];

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  -- Marks a collection as existing (so an empty list is kept and not re-seeded).
  CREATE TABLE IF NOT EXISTS collections (
    name       TEXT PRIMARY KEY,
    saved_at   TEXT NOT NULL
  );

  -- One row per record. data holds the record as JSON.
  CREATE TABLE IF NOT EXISTS records (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    collection  TEXT    NOT NULL,
    position    INTEGER NOT NULL,
    data        TEXT    NOT NULL,
    FOREIGN KEY (collection) REFERENCES collections(name) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection, position);
`);

const selectExists = db.prepare('SELECT name FROM collections WHERE name = ?');
const selectRecords = db.prepare('SELECT data FROM records WHERE collection = ? ORDER BY position ASC, id ASC');
const deleteRecords = db.prepare('DELETE FROM records WHERE collection = ?');
const insertRecord = db.prepare('INSERT INTO records (collection, position, data) VALUES (?, ?, ?)');
const upsertCollection = db.prepare(`
  INSERT INTO collections (name, saved_at) VALUES (?, ?)
  ON CONFLICT(name) DO UPDATE SET saved_at = excluded.saved_at
`);

export function loadCollection(name) {
  if (!selectExists.get(name)) return { exists: false, data: [] };
  const rows = selectRecords.all(name);
  return { exists: true, data: rows.map((r) => JSON.parse(r.data)) };
}

// Replaces the whole collection with the given array, in one transaction.
export function saveCollection(name, items) {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    upsertCollection.run(name, now);
    deleteRecords.run(name);
    items.forEach((item, position) => insertRecord.run(name, position, JSON.stringify(item)));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { saved: items.length, savedAt: now };
}
