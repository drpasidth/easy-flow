// Resets the database to the default chart of accounts with no transactions.
//  1. Backs up the owner data to data/backups/owner-backup-<time>.json
//  2. Replaces the chart of accounts with the default chart (all opening balances = 0)
//  3. Empties sales, purchase, journal and stock transaction collections
// Contacts, products, users, currencies and company settings are kept.
// Stop the server (close the Easy-Flow API window) before running:  node server/reset-to-default.mjs
import { ready, pool, saveCollection, backupScope, DB_LABEL } from './db.js';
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

await ready;
console.log(`Database: ${DB_LABEL}`);
const backupFile = await backupScope('', 'owner');
console.log(`Backup written: data/backups/${backupFile}`);

const chart = withParents(DEFAULT_COA.map((a) => ({ ...a, openingBalance: 0 })));
console.log(`Chart of accounts: ${(await saveCollection('accounts', chart)).saved} accounts, opening balances set to 0.`);

for (const name of TRANSACTION_COLLECTIONS) {
  await saveCollection(name, []);
  console.log(`Cleared ${name}`);
}
console.log('Done. Restart the app (run.bat) and refresh the browser.');
await pool.end();
