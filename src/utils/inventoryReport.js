// Inventory reports (รายงานคลังสินค้า): stock on hand, stock by location, movements in a period.
// Uses products (onHand, cost, locations) and stockMovements (receive / issue / transfer).
import * as XLSX from 'xlsx';
import { locationMap, locationOnHand, UNASSIGNED } from './stockLocations';

const num = (v) => Number(v || 0);
const r2 = (n) => Math.round(n * 100) / 100;

export const locationLabel = (code, stockLocations = []) => {
  if (code === UNASSIGNED || code === undefined || code === null) return 'Unassigned';
  const found = stockLocations.find((l) => l.code === code);
  return found?.name ? `${code} - ${found.name}` : code;
};

// One row per product: total on hand, unit cost and value (on hand x cost).
export function stockOnHandRows(products = []) {
  return products
    .map((p) => {
      const qty = num(p.onHand);
      const cost = num(p.cost);
      return {
        productId: p.id, code: p.code || '', name: p.name || '', unit: p.unit || '',
        qty, cost: r2(cost), value: r2(qty * cost),
      };
    })
    .sort((a, b) => String(a.code).localeCompare(String(b.code)));
}

// One row per product and location with stock (Unassigned included). filterLoc: undefined = all locations.
export function stockByLocationRows(products = [], stockLocations = [], filterLoc) {
  const rows = [];
  for (const p of products) {
    const cost = num(p.cost);
    const codes = [...new Set([...Object.keys(locationMap(p)), UNASSIGNED])];
    for (const loc of codes) {
      if (filterLoc !== undefined && loc !== filterLoc) continue;
      const qty = locationOnHand(p, loc);
      if (qty === 0) continue;
      rows.push({
        location: loc, locationName: locationLabel(loc, stockLocations),
        productId: p.id, code: p.code || '', name: p.name || '', unit: p.unit || '',
        qty, cost: r2(cost), value: r2(qty * cost),
      });
    }
  }
  return rows.sort((a, b) => a.locationName.localeCompare(b.locationName) || String(a.code).localeCompare(String(b.code)));
}

// Movements whose date is inside [from, to]. Newest first.
export function movementsInRange(movements = [], from, to) {
  return movements
    .filter((m) => {
      const d = String(m.date || '').slice(0, 10);
      return d && (!from || d >= from) && (!to || d <= to);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

// Per product totals of receive, issue and transfer quantities.
export function movementSummaryRows(list) {
  const map = new Map();
  for (const m of list) {
    const key = String(m.productId ?? m.productCode);
    const row = map.get(key) || {
      key, code: m.productCode || '', name: m.productName || '', unit: m.unit || '',
      received: 0, issued: 0, transferred: 0,
    };
    const q = num(m.qty);
    if (m.type === 'receive') row.received += q;
    else if (m.type === 'issue') row.issued += q;
    else if (m.type === 'transfer') row.transferred += q;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => String(a.code).localeCompare(String(b.code)));
}

export const MOVEMENT_TYPE_LABEL = { receive: 'Receive', issue: 'Issue', transfer: 'Relocate' };

export function inventoryTotals(onHandRows) {
  return onHandRows.reduce(
    (s, r) => ({ items: s.items + 1, qty: s.qty + r.qty, value: r2(s.value + r.value) }),
    { items: 0, qty: 0, value: 0 },
  );
}

// Excel workbook: stock on hand, stock by location, movements in the period.
export function exportInventoryExcel({ onHand, byLocation, movements, stockLocations, from, to }) {
  const wb = XLSX.utils.book_new();
  const sheet = (title, header, rows, widths) => {
    const ws = XLSX.utils.aoa_to_sheet([[title], [`Period: ${from || '-'} to ${to || '-'}`], [], header, ...rows]);
    ws['!cols'] = widths.map((wch) => ({ wch }));
    return ws;
  };
  XLSX.utils.book_append_sheet(wb, sheet('Stock on hand',
    ['Code', 'Product', 'Unit', 'On hand', 'Unit cost', 'Value'],
    onHand.map((r) => [r.code, r.name, r.unit, r.qty, r.cost, r.value]),
    [14, 36, 10, 12, 12, 14]), 'Stock on hand');
  XLSX.utils.book_append_sheet(wb, sheet('Stock by location',
    ['Location', 'Code', 'Product', 'Unit', 'Qty', 'Unit cost', 'Value'],
    byLocation.map((r) => [r.locationName, r.code, r.name, r.unit, r.qty, r.cost, r.value]),
    [28, 14, 36, 10, 12, 12, 14]), 'By location');
  XLSX.utils.book_append_sheet(wb, sheet('Movements',
    ['Date', 'Type', 'Code', 'Product', 'Unit', 'Qty', 'Location', 'To location', 'Ref', 'Note'],
    movements.map((m) => [
      m.date, MOVEMENT_TYPE_LABEL[m.type] || m.type, m.productCode, m.productName, m.unit || '', num(m.qty),
      locationLabel(m.location, stockLocations), m.type === 'transfer' ? locationLabel(m.toLocation, stockLocations) : '',
      m.ref || '', m.note || '',
    ]),
    [12, 10, 14, 36, 10, 10, 28, 28, 16, 24]), 'Movements');
  XLSX.writeFile(wb, `inventory-report_${from || 'all'}_${to || 'all'}.xlsx`);
}
