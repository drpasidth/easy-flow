import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// PostgreSQL connection string, read from DATABASE_EASYFLOW in .env, e.g.
//   DATABASE_EASYFLOW=postgres://easyflow_user:PASSWORD@127.0.0.1:5432/easyflow
const DATABASE_URL = process.env.DATABASE_EASYFLOW || '';
if (!DATABASE_URL) {
  throw new Error('DATABASE_EASYFLOW is not set. Add the PostgreSQL connection string to .env.');
}
// Printed in logs. The password is never shown.
export const DB_LABEL = (() => {
  try {
    const u = new URL(DATABASE_URL);
    return `postgres://${u.username}@${u.host}${u.pathname}`;
  } catch {
    return 'postgres (unparsed DATABASE_EASYFLOW)';
  }
})();

export const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 10 });

// Folder for JSON backups taken before a reset (replaces the old SQLite file copies).
export const BACKUP_DIR = path.join(__dirname, '..', 'data', 'backups');

// Every app data list. Only these names are accepted by the API.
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

// Each row belongs to a scope: '' is the owner database, and each tenant id is its own scope.
// This keeps tenant data separate, the same way the old per-tenant SQLite files did.
// `data` is stored as json (not jsonb) so the text is kept exactly as saved.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS collections (
    scope    TEXT NOT NULL,
    name     TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    PRIMARY KEY (scope, name)
  );
  CREATE TABLE IF NOT EXISTS records (
    id         BIGSERIAL PRIMARY KEY,
    scope      TEXT    NOT NULL,
    collection TEXT    NOT NULL,
    position   INTEGER NOT NULL,
    data       JSON    NOT NULL,
    FOREIGN KEY (scope, collection) REFERENCES collections (scope, name) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_records_collection ON records (scope, collection, position);
`;

// Creates the tables on first use. Every read and write waits for this.
export const ready = pool.query(SCHEMA);
ready.catch((err) => console.error('PostgreSQL schema setup failed:', err.message));

export function makeStore(scope) {
  return {
    scope,
    async load(name) {
      await ready;
      const exists = await pool.query('SELECT 1 FROM collections WHERE scope = $1 AND name = $2', [scope, name]);
      if (exists.rowCount === 0) return { exists: false, data: [] };
      const { rows } = await pool.query(
        'SELECT data FROM records WHERE scope = $1 AND collection = $2 ORDER BY position ASC, id ASC',
        [scope, name],
      );
      return { exists: true, data: rows.map((r) => r.data) };
    },
    // Replaces the whole collection with the given array, in one transaction.
    async save(name, items) {
      await ready;
      const now = new Date().toISOString();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO collections (scope, name, saved_at) VALUES ($1, $2, $3)
           ON CONFLICT (scope, name) DO UPDATE SET saved_at = EXCLUDED.saved_at`,
          [scope, name, now],
        );
        await client.query('DELETE FROM records WHERE scope = $1 AND collection = $2', [scope, name]);
        if (items.length) {
          await client.query(
            `INSERT INTO records (scope, collection, position, data)
             SELECT $1::text, $2::text, t.pos, t.data::json
             FROM unnest($3::int[], $4::text[]) AS t(pos, data)`,
            [scope, name, items.map((_, i) => i), items.map((item) => JSON.stringify(item))],
          );
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
      return { saved: items.length, savedAt: now };
    },
  };
}

const ownerStore = makeStore('');
export const loadCollection = (name) => ownerStore.load(name);
export const saveCollection = (name, items) => ownerStore.save(name, items);

// Tenant ids look like "t-1797117679493-sz80na". Anything else is refused so it cannot be used as a scope.
export function assertTenantId(tenantId) {
  if (!/^t-[A-Za-z0-9-]+$/.test(String(tenantId || ''))) throw Object.assign(new Error('Invalid tenant id'), { status: 400 });
  return tenantId;
}

export function tenantStore(tenantId) {
  return makeStore(assertTenantId(tenantId));
}

export async function tenantDbExists(tenantId) {
  await ready;
  const { rowCount } = await pool.query('SELECT 1 FROM collections WHERE scope = $1 LIMIT 1', [assertTenantId(tenantId)]);
  return rowCount > 0;
}

// All tenant ids that have data in the database.
export async function listTenantDbIds() {
  await ready;
  const { rows } = await pool.query("SELECT DISTINCT scope FROM collections WHERE scope <> '' ORDER BY scope");
  return rows.map((r) => r.scope);
}

// Writes all collections of one scope ('' = owner) to a JSON file in data/backups before a reset.
// Returns the file name.
export async function backupScope(scope, label) {
  await ready;
  const store = makeStore(scope);
  const { rows: names } = await pool.query('SELECT name FROM collections WHERE scope = $1 ORDER BY name', [scope]);
  const collections = {};
  for (const { name } of names) collections[name] = await store.load(name);
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = `${label}-backup-${stamp}.json`;
  fs.writeFileSync(path.join(BACKUP_DIR, file), JSON.stringify({ scope, exportedAt: new Date().toISOString(), collections }, null, 2));
  return file;
}
