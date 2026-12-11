// Builds Excel workbooks and PDF files for the Financial Statements.
// Uses the same calculation functions as the on-screen view, so the numbers match.
import * as XLSX from 'xlsx';
import html2pdf from 'html2pdf.js';
import { trialBalance, profitAndLoss, balanceSheet, cashFlow } from './financialStatements';

const SHEET_NAMES = {
  trial_balance: 'Trial Balance',
  profit_loss: 'Profit & Loss',
  balance_sheet: 'Balance Sheet',
  cash_flow: 'Cash Flow',
};

const FILE_NAMES = {
  trial_balance: 'trial-balance',
  profit_loss: 'profit-and-loss',
  balance_sheet: 'balance-sheet',
  cash_flow: 'cash-flow',
};

// Adds a heading, a column header row, the amount rows and a total row.
function amountBlock(aoa, heading, rows, totalLabel, total) {
  aoa.push([heading]);
  aoa.push(['Code', 'Account', 'Amount']);
  rows.forEach((r) => aoa.push([r.code, r.name, r.amount]));
  aoa.push(['', totalLabel, total]);
  aoa.push([]);
}

function buildRows(view, journals, accountMap, range) {
  const aoa = [];
  if (view === 'trial_balance') {
    const tb = trialBalance(journals, accountMap, range);
    aoa.push(['Code', 'Account', 'Debit', 'Credit', 'Balance Dr', 'Balance Cr']);
    tb.rows.forEach((r) => aoa.push([r.code, r.name, r.debit, r.credit, r.balanceDr, r.balanceCr]));
    aoa.push(['', 'Total', tb.totals.debit, tb.totals.credit, tb.totals.balanceDr, tb.totals.balanceCr]);
  } else if (view === 'profit_loss') {
    const pl = profitAndLoss(journals, accountMap, range);
    amountBlock(aoa, 'Revenue', pl.revenue, 'Total revenue', pl.totalRevenue);
    amountBlock(aoa, 'Expenses', pl.expenses, 'Total expenses', pl.totalExpenses);
    aoa.push(['', pl.netProfit >= 0 ? 'Net profit' : 'Net loss', pl.netProfit]);
  } else if (view === 'balance_sheet') {
    const bs = balanceSheet(journals, accountMap, range);
    amountBlock(aoa, 'Assets', bs.assets, 'Total assets', bs.totalAssets);
    amountBlock(aoa, 'Liabilities', bs.liabilities, 'Total liabilities', bs.totalLiabilities);
    amountBlock(aoa, 'Equity', bs.equity, 'Total equity', bs.totalEquity);
    aoa.push(['', 'Total liabilities & equity', bs.totalLiabilitiesAndEquity]);
  } else if (view === 'cash_flow') {
    const cf = cashFlow(journals, accountMap, range);
    aoa.push(['', 'Opening cash', cf.opening]);
    amountBlock(aoa, 'Operating activities', cf.sections.operating, 'Net cash from operating activities', cf.totals.operating);
    amountBlock(aoa, 'Investing activities', cf.sections.investing, 'Net cash from investing activities', cf.totals.investing);
    amountBlock(aoa, 'Financing activities', cf.sections.financing, 'Net cash from financing activities', cf.totals.financing);
    aoa.push(['', 'Net change in cash', cf.netChange]);
    aoa.push(['', 'Closing cash', cf.closing]);
  }
  return aoa;
}

// Period text used in the header of both exports.
export function periodLabel(view, range) {
  if (view === 'balance_sheet') return range?.to ? `As of ${range.to}` : 'As of all entries';
  return range ? `${range.from} to ${range.to}` : 'All dates';
}

const fileBase = (view, range) =>
  `${FILE_NAMES[view]}_${range?.from || 'all'}_${range?.to || 'all'}`;

export function exportStatementExcel({ view, title, journals, accountMap, range }) {
  const header = [[title], [periodLabel(view, range)], []];
  const aoa = [...header, ...buildRows(view, journals, accountMap, range)];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 14 }, { wch: 48 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, SHEET_NAMES[view]);
  XLSX.writeFile(wb, `${fileBase(view, range)}.xlsx`);
}

// Saves the on-screen statement element as a PDF (A4 portrait).
export async function exportStatementPdf({ view, element, range }) {
  if (!element) return;
  await html2pdf()
    .set({
      margin: 10,
      filename: `${fileBase(view, range)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    })
    .from(element)
    .save();
}
