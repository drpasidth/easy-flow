// Date ranges for budget years, and the dated collections that belong to them.
// Dates are stored as YYYY-MM-DD strings, so they can be compared directly.

const pad = (n) => String(n).padStart(2, '0');

// Budget year 2026 starting in April -> { from: '2026-04-01', to: '2027-03-31' }.
export function budgetYearRange(year, startMonth) {
  const y = Number(year);
  const m = Number(startMonth) || 1;
  const endYear = m === 1 ? y : y + 1;
  const endMonth = m === 1 ? 12 : m - 1;
  const lastDay = new Date(endYear, endMonth, 0).getDate();
  return { from: `${y}-${pad(m)}-01`, to: `${endYear}-${pad(endMonth)}-${pad(lastDay)}` };
}

// Collections whose records have a date, and the field that holds it.
export const BUDGET_DATE_FIELDS = {
  salesOrders: 'sodate',
  quotations: 'qtdate',
  invoices: 'invdate',
  receipts: 'rcdate',
  deliveryNotes: 'dndate',
  creditDebitNotes: 'date',
  purchaseOrders: 'date',
  apBills: 'billDate',
  journals: 'date',
  stockMovements: 'date',
};

export function isInBudgetYear(record, field, range) {
  const d = record?.[field];
  return typeof d === 'string' && d >= range.from && d <= range.to;
}
