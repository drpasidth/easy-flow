import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Owner database: holds the tenant list and the owner's own accounts.
export const DB_PATH = process.env.EASYFLOW_DB || path.join(__dirname, '..', 'data', 'easyflow.db');
// Each approved tenant has its own database file in this folder.
export const TENANT_DB_DIR = path.join(__dirname, '..', 'data', 'tenants');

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
  'sessionSettings',
  'legalAcceptances',
  'creditDebitNotes',
  'paymentOrders',
  'whtRecords',
  'incomeReceipts',
  'payrollEmployees',
  'payrollRuns',
  'payrollSettings',
  'costCenters',
  'productionLots',
  'productionSettings',
  'tenants',
  'supportMessages',
];

const SCHEMA = `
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
`;

// Opens (and creates, if missing) a database file and returns its load/save functions.
export function openStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);

  const selectExists = db.prepare('SELECT name FROM collections WHERE name = ?');
  const selectRecords = db.prepare('SELECT data FROM records WHERE collection = ? ORDER BY position ASC, id ASC');
  const deleteRecords = db.prepare('DELETE FROM records WHERE collection = ?');
  const insertRecord = db.prepare('INSERT INTO records (collection, position, data) VALUES (?, ?, ?)');
  const upsertCollection = db.prepare(`
    INSERT INTO collections (name, saved_at) VALUES (?, ?)
    ON CONFLICT(name) DO UPDATE SET saved_at = excluded.saved_at
  `);

  return {
    db,
    load(name) {
      if (!selectExists.get(name)) return { exists: false, data: [] };
      const rows = selectRecords.all(name);
      return { exists: true, data: rows.map((r) => JSON.parse(r.data)) };
    },
    // Replaces the whole collection with the given array, in one transaction.
    save(name, items) {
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
    },
  };
}

const owner = openStore(DB_PATH);
export const db = owner.db;
export const loadCollection = (name) => owner.load(name);
export const saveCollection = (name, items) => owner.save(name, items);

// Tenant ids look like "t-1797117679493-sz80na". Anything else is refused so it cannot form a path.
export function tenantDbPath(tenantId) {
  if (!/^t-[A-Za-z0-9-]+$/.test(String(tenantId || ''))) throw Object.assign(new Error('Invalid tenant id'), { status: 400 });
  return path.join(TENANT_DB_DIR, `${tenantId}.db`);
}

const tenantStores = new Map();
// Returns the store for a tenant. The first call creates a fresh database file for that tenant.
export function tenantStore(tenantId) {
  const file = tenantDbPath(tenantId);
  if (!tenantStores.has(file)) tenantStores.set(file, openStore(file));
  return tenantStores.get(file);
}

export function tenantDbExists(tenantId) {
  return fs.existsSync(tenantDbPath(tenantId));
}

// All tenant database ids that exist on disk.
export function listTenantDbIds() {
  if (!fs.existsSync(TENANT_DB_DIR)) return [];
  return fs.readdirSync(TENANT_DB_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((f) => f.slice(0, -3));
}
