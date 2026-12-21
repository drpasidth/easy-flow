// Resets the database to the default chart of accounts with no transactions.
//  1. Backs up the database file to data/easyflow-backup-<time>.db
//  2. Replaces the chart of accounts with the default chart (all opening balances = 0)
//  3. Empties sales, purchase, journal and stock transaction collections
// Contacts, products, users, currencies and company settings are kept.
// Stop the server (close the Easy-Flow API window) before running:  node server/reset-to-default.mjs
import { db, DB_PATH, saveCollection } from './db.js';
import { DEFAULT_COA } from '../src/data/defaultCoa.js';
import { withParents } from '../src/data/chartOfAccounts.js';

const TRANSACTION_COLLECTIONS = [
  'salesOrders',
  'quotations',
  'invoices',
  'receipts',
  'deliveryNotes',
  'purchaseOrders',
  'accountPayables',
  'journals',
  'stockMovements',
  'paymentOrders',
  'whtRecords',
  'incomeReceipts',
  'payrollRuns',
];

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = DB_PATH.replace(/\.db$/i, `-backup-${stamp}.db`);
db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
console.log(`Backup written: ${backupPath}`);

const chart = withParents(DEFAULT_COA.map((a) => ({ ...a, openingBalance: 0 })));
console.log(`Chart of accounts: ${saveCollection('accounts', chart).saved} accounts, opening balances set to 0.`);

for (const name of TRANSACTION_COLLECTIONS) {
  saveCollection(name, []);
  console.log(`Cleared ${name}`);
}
console.log('Done. Restart the app (run.bat) and refresh the browser.');
