// One-off/idempotent fix for the chart of accounts stored in PostgreSQL (collection "accounts").
//  1. Backs up the owner data to data/backups/owner-backup-<time>.json
//  2. Adds parentCode to every stored account and recalculates header/postable flags
//  3. Adds any standard Thai chart account that is missing from the database
// Run:  node server/migrate-coa.mjs
import { ready, pool, loadCollection, saveCollection, backupScope, DB_LABEL } from './db.js';
import { STANDARD_COA, withParents } from '../src/data/chartOfAccounts.js';

await ready;
console.log(`Database: ${DB_LABEL}`);
const backupFile = await backupScope('', 'owner');
console.log(`Backup written: data/backups/${backupFile}`);

const { exists, data: stored } = await loadCollection('accounts');
const storedCodes = new Set(stored.map((a) => String(a.code)));
const missing = STANDARD_COA.filter((a) => !storedCodes.has(String(a.code)));

// Stored records keep their own names; only missing standard accounts are added.
const chart = withParents([...stored, ...missing]);
const withoutParent = chart.filter((a) => !a.parentCode && String(a.code).slice(1) !== '000').length;

if (!exists && stored.length === 0) {
  console.log('No accounts collection yet; the app will seed it from the standard chart.');
} else {
  const result = await saveCollection('accounts', chart);
  console.log(`Saved ${result.saved} accounts (added ${missing.length} missing standard accounts).`);
  console.log(`Accounts with no parent and not top-level: ${withoutParent}`);
}
await pool.end();
