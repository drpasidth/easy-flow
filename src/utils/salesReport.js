// Sales Report calculations built from invoices. Cancelled invoices are excluded.
// Dates are YYYY-MM-DD strings; a range is { from, to } and both are required.
import * as XLSX from 'xlsx';

const num = (v) => Number(v || 0);
const r2 = (n) => Math.round(n * 100) / 100;
const dateOnly = (d) => (d ? String(d).slice(0, 10) : '');

// Invoices whose invoice date is inside the range and that are not cancelled.
// Each returned row keeps the invoice fields and adds `date` (the invoice date).
export function filterSales(invoices, from, to) {
  return (invoices || [])
    .map((inv) => ({ ...inv, date: dateOnly(inv.invdate) }))
    .filter((inv) => inv.date && inv.date >= from && inv.date <= to && inv.status !== 'cancelled');
}

// Headline numbers for the range.
export function salesSummary(list) {
  const customers = new Set();
  const statusCounts = {};
  let qty = 0;
  let subtotal = 0;
  let vat = 0;
  let total = 0;
  for (const so of list) {
    customers.add(so.customerId || so.customerName || '-');
    statusCounts[so.status || '-'] = (statusCounts[so.status || '-'] || 0) + 1;
    (so.items || []).forEach((it) => { qty += num(it.qty); });
    subtotal += num(so.subtotal);
    vat += num(so.vat);
    total += num(so.total);
  }
  const orders = list.length;
  return {
    orders,
    customers: customers.size,
    qty,
    subtotal: r2(subtotal),
    vat: r2(vat),
    total: r2(total),
    average: orders ? r2(total / orders) : 0,
    statusCounts,
  };
}

// One row per month that has sales, oldest first.
export function salesByMonth(list) {
  const map = new Map();
  for (const so of list) {
    const key = so.date.slice(0, 7);
    const row = map.get(key) || { key, orders: 0, subtotal: 0, vat: 0, total: 0 };
    row.orders += 1;
    row.subtotal += num(so.subtotal);
    row.vat += num(so.vat);
    row.total += num(so.total);
    map.set(key, row);
  }
  return [...map.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((r) => ({ ...r, subtotal: r2(r.subtotal), vat: r2(r.vat), total: r2(r.total) }));
}

// Product rows, largest sales first. Amount is the line amount before order discounts.
export function salesByProduct(list) {
  const map = new Map();
  for (const so of list) {
    for (const it of so.items || []) {
      const key = String(it.productId || it.productCode || it.productName || '-');
      const row = map.get(key) || {
        key, code: it.productCode || '', name: it.productName || it.description || key,
        unit: it.unit || '', qty: 0, amount: 0,
      };
      row.qty += num(it.qty);
      row.amount += num(it.amount);
      map.set(key, row);
    }
  }
  const rows = [...map.values()].sort((a, b) => b.amount - a.amount);
  const grand = rows.reduce((s, r) => s + r.amount, 0);
  return rows.map((r) => ({
    ...r,
    amount: r2(r.amount),
    share: grand ? (r.amount / grand) * 100 : 0,
  }));
}

// Grouped totals by a field of the order (customer or salesperson).
function groupBy(list, keyOf, labelOf) {
  const map = new Map();
  for (const so of list) {
    const key = keyOf(so);
    const row = map.get(key) || { key, name: labelOf(so), orders: 0, total: 0 };
    row.orders += 1;
    row.total += num(so.total);
    map.set(key, row);
  }
  const rows = [...map.values()].sort((a, b) => b.total - a.total);
  const grand = rows.reduce((s, r) => s + r.total, 0);
  return rows.map((r) => ({
    ...r,
    total: r2(r.total),
    share: grand ? (r.total / grand) * 100 : 0,
  }));
}

export const salesByCustomer = (list) =>
  groupBy(list, (so) => so.customerId || so.customerName || '-', (so) => so.customerName || '-');

export const salesBySalesperson = (list) =>
  groupBy(list, (so) => so.salespersonId || so.salespersonName || '-', (so) => so.salespersonName || '-');

// Excel workbook with one sheet per report section.
export function exportSalesReportExcel({ list, from, to }) {
  const period = [`Period: ${from} to ${to}`];
  const sheet = (title, header, rows) => {
    const ws = XLSX.utils.aoa_to_sheet([[title], period, [], header, ...rows]);
    ws['!cols'] = header.map((h) => ({ wch: Math.max(12, String(h).length + 4) }));
    return ws;
  };
  const s = salesSummary(list);
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(wb, sheet('Sales Summary', ['Metric', 'Value'], [
    ['Invoices', s.orders],
    ['Customers', s.customers],
    ['Quantity sold', s.qty],
    ['Subtotal (excl. VAT)', s.subtotal],
    ['VAT', s.vat],
    ['Total (incl. VAT)', s.total],
    ['Average order value', s.average],
  ]), 'Summary');

  XLSX.utils.book_append_sheet(wb, sheet('Sales by Month',
    ['Month', 'Orders', 'Subtotal', 'VAT', 'Total'],
    salesByMonth(list).map((r) => [r.key, r.orders, r.subtotal, r.vat, r.total])), 'By Month');

  XLSX.utils.book_append_sheet(wb, sheet('Sales by Product',
    ['Code', 'Product', 'Unit', 'Qty', 'Amount', 'Share %'],
    salesByProduct(list).map((r) => [r.code, r.name, r.unit, r.qty, r.amount, r2(r.share)])), 'By Product');

  XLSX.utils.book_append_sheet(wb, sheet('Sales by Customer',
    ['Customer', 'Orders', 'Total', 'Share %'],
    salesByCustomer(list).map((r) => [r.name, r.orders, r.total, r2(r.share)])), 'By Customer');

  XLSX.utils.book_append_sheet(wb, sheet('Sales by Salesperson',
    ['Salesperson', 'Orders', 'Total', 'Share %'],
    salesBySalesperson(list).map((r) => [r.name, r.orders, r.total, r2(r.share)])), 'By Salesperson');

  XLSX.writeFile(wb, `sales-report_${from}_${to}.xlsx`);
}
