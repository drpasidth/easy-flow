// One-off/idempotent fix for the chart of accounts stored in SQLite (collection "accounts").
//  1. Backs up the database file to data/easyflow-backup-<time>.db
//  2. Adds parentCode to every stored account and recalculates header/postable flags
//  3. Adds any standard Thai chart account that is missing from the database
// Run:  node server/migrate-coa.mjs
import { db, DB_PATH, loadCollection, saveCollection } from './db.js';
import { STANDARD_COA, withParents } from '../src/data/chartOfAccounts.js';

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = DB_PATH.replace(/\.db$/i, `-backup-${stamp}.db`);
db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
console.log(`Backup written: ${backupPath}`);

const { exists, data: stored } = loadCollection('accounts');
const storedCodes = new Set(stored.map((a) => String(a.code)));
const missing = STANDARD_COA.filter((a) => !storedCodes.has(String(a.code)));

// Stored records keep their own names; only missing standard accounts are added.
const chart = withParents([...stored, ...missing]);
const withoutParent = chart.filter((a) => !a.parentCode && String(a.code).slice(1) !== '000').length;

if (!exists && stored.length === 0) {
  console.log('No accounts collection yet; the app will seed it from the standard chart.');
} else {
  const result = saveCollection('accounts', chart);
  console.log(`Saved ${result.saved} accounts (added ${missing.length} missing standard accounts).`);
  console.log(`Accounts with no parent and not top-level: ${withoutParent}`);
}
