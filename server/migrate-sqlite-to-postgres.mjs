// Copies the SQLite data (data/easyflow.db and data/tenants/*.db) into PostgreSQL (DATABASE_EASYFLOW).
// The SQLite files are only read. They are never changed or deleted.
//
// Usage (run from the project folder, with the API stopped for the final run):
//   node server/migrate-sqlite-to-postgres.mjs --dry-run     reads SQLite and prints counts, writes nothing
//   node server/migrate-sqlite-to-postgres.mjs               copies into an EMPTY PostgreSQL database
//   node server/migrate-sqlite-to-postgres.mjs --replace     deletes ALL data in PostgreSQL first, then copies
//
// Options: --owner=<file.db>   --tenants-dir=<folder>
// After copying, every record is read back from PostgreSQL and compared with the SQLite original.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, def) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const DRY_RUN = flag('dry-run');
const REPLACE = flag('replace');
const ownerFile = opt('owner', path.join(here, '..', 'data', 'easyflow.db'));
const tenantsDir = opt('tenants-dir', path.join(here, '..', 'data', 'tenants'));

// Returns Map<collectionName, { savedAt, texts }>. texts are the raw JSON strings, copied as they are.
function readSqlite(file) {
  const out = new Map();
  const db = new DatabaseSync(file);
  try {
    const cols = db.prepare('SELECT name, saved_at FROM collections ORDER BY name').all();
    const recs = db.prepare('SELECT data FROM records WHERE collection = ? ORDER BY position ASC, id ASC');
    for (const c of cols) {
      out.set(c.name, { savedAt: c.saved_at, texts: recs.all(c.name).map((r) => r.data) });
    }
  } finally {
    db.close();
  }
  return out;
}

const sources = [];
if (!fs.existsSync(ownerFile)) {
  console.error(`Owner database not found: ${ownerFile}`);
  process.exit(1);
}
const owner = readSqlite(ownerFile);
sources.push({ scope: '', label: 'owner', file: ownerFile, collections: owner });

// Only tenant files that are listed in the owner's "tenants" collection are copied.
// Backup copies (names with "-backup-") and leftovers are skipped.
const tenantIds = new Set((owner.get('tenants')?.texts || []).map((t) => JSON.parse(t).id));
for (const f of fs.existsSync(tenantsDir) ? fs.readdirSync(tenantsDir) : []) {
  if (!f.endsWith('.db')) continue;
  const id = f.slice(0, -3);
  if (!tenantIds.has(id)) {
    console.log(`SKIP ${f}: not a tenant in the owner list (backup or leftover file)`);
    continue;
  }
  sources.push({ scope: id, label: `tenant ${id}`, file: path.join(tenantsDir, f), collections: readSqlite(path.join(tenantsDir, f)) });
}

// Report
let totalCollections = 0;
let totalRecords = 0;
for (const src of sources) {
  const recs = [...src.collections.values()].reduce((n, c) => n + c.texts.length, 0);
  totalCollections += src.collections.size;
  totalRecords += recs;
  console.log(`${src.label}: ${src.collections.size} collections, ${recs} records  (${path.basename(src.file)})`);
  for (const [name, c] of src.collections) {
    if (c.texts.length) console.log(`    ${name}: ${c.texts.length}`);
  }
}
console.log(`Total: ${sources.length} databases, ${totalCollections} collections, ${totalRecords} records.`);

if (DRY_RUN) {
  console.log('Dry run: nothing was written to PostgreSQL.');
  process.exit(0);
}

async function main() {
  const { pool, ready, DB_LABEL } = await import('./db.js');
  await ready;
  console.log(`Target: ${DB_LABEL}`);
  const client = await pool.connect();
  try {
    const { rows: [{ n }] } = await client.query('SELECT count(*)::int AS n FROM records');
    if (n > 0 && !REPLACE) {
      console.error(`PostgreSQL already has ${n} records. Nothing was written. Use --replace to clear it first.`);
      return 1;
    }

    await client.query('BEGIN');
    if (REPLACE) await client.query('DELETE FROM collections'); // records are removed by cascade
    for (const src of sources) {
      for (const [name, c] of src.collections) {
        await client.query('INSERT INTO collections (scope, name, saved_at) VALUES ($1, $2, $3)', [src.scope, name, c.savedAt]);
        if (c.texts.length) {
          await client.query(
            `INSERT INTO records (scope, collection, position, data)
             SELECT $1::text, $2::text, t.pos, t.data::json
             FROM unnest($3::int[], $4::text[]) AS t(pos, data)`,
            [src.scope, name, c.texts.map((_, i) => i), c.texts],
          );
        }
      }
    }
    await client.query('COMMIT');
    console.log('Copied. Verifying...');

    // Read everything back and compare with the SQLite data.
    let problems = 0;
    for (const src of sources) {
      const { rows: colRows } = await client.query('SELECT name FROM collections WHERE scope = $1', [src.scope]);
      if (colRows.length !== src.collections.size) {
        console.error(`MISMATCH ${src.label}: collections ${colRows.length} in PostgreSQL, ${src.collections.size} in SQLite`);
        problems++;
      }
      for (const [name, c] of src.collections) {
        const { rows } = await client.query(
          'SELECT data FROM records WHERE scope = $1 AND collection = $2 ORDER BY position ASC, id ASC',
          [src.scope, name],
        );
        const same = rows.length === c.texts.length
          && rows.every((r, i) => JSON.stringify(r.data) === JSON.stringify(JSON.parse(c.texts[i])));
        if (!same) {
          console.error(`MISMATCH ${src.label} / ${name}: PostgreSQL ${rows.length} rows, SQLite ${c.texts.length} rows`);
          problems++;
        }
      }
    }
    if (problems) {
      console.error(`Verification FAILED with ${problems} problem(s). Do not start the app until this is resolved.`);
      return 1;
    }
    console.log(`Verified OK: ${sources.length} databases, ${totalCollections} collections, ${totalRecords} records.`);
    return 0;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main()
  .then((code) => { process.exitCode = code; })
  .catch((err) => { console.error('Migration failed, nothing was kept:', err.message); process.exitCode = 1; });
