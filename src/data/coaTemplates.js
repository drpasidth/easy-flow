// Chart-of-accounts templates the user can load: the standard chart and the Express program's chart.
import { STANDARD_COA, withParents } from './chartOfAccounts.js';
import { EXPRESS_ACCOUNTS } from './expressCoa.js';

export const COA_TEMPLATES = [
  { key: 'standard', label: 'ผังบัญชีมาตรฐาน (Standard)' },
  { key: 'express', label: 'ผังบัญชี Express' },
];

const TEMPLATE_ACCOUNTS = {
  standard: STANDARD_COA,
  express: withParents(EXPRESS_ACCOUNTS.map((a) => ({ ...a, header: false, postable: true }))),
};

// Accounts of a template with zero opening balances, ready to store as the chart.
export function templateAccounts(key) {
  const list = TEMPLATE_ACCOUNTS[key];
  if (!list) throw new Error(`Unknown chart template: ${key}`);
  return list.map((a) => ({ ...a, openingBalance: 0 }));
}
