// Aggregations for the Dashboard. Pure functions (no React) so they can be tested with node.

const DAY = 86400000;
export const LOW_STOCK_LEVEL = 5;
const pad = (n) => String(n).padStart(2, '0');
const num = (v) => Number(v) || 0;

// Accepts 'YYYY-MM-DD' (local date, as saved by the app), ISO strings, or Date objects.
export const toDate = (v) => {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v) ? null : new Date(v.getFullYear(), v.getMonth(), v.getDate());
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(v);
  return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export const AGING_BUCKETS = [
  { label: 'Current', min: -Infinity, max: 0 },
  { label: '1–30 days', min: 1, max: 30 },
  { label: '31–60 days', min: 31, max: 60 },
  { label: '61–90 days', min: 61, max: 90 },
  { label: 'Over 90 days', min: 91, max: Infinity },
];

export function buildDashboardStats(data = {}, now = new Date(), months = 6) {
  const {
    invoices = [], receipts = [], stockMovements = [], products = [],
    salesOrders = [], deliveryNotes = [],
  } = data;
  const today = toDate(now);

  // Last `months` months, oldest first; the last entry is the current month.
  const monthList = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    monthList.push({ key: monthKey(d), label: d.toLocaleString('en-US', { month: 'short', year: '2-digit' }) });
  }
  const idx = Object.fromEntries(monthList.map((m, i) => [m.key, i]));
  const sales = monthList.map((m) => ({ ...m, total: 0, count: 0 }));
  const cash = monthList.map((m) => ({ ...m, total: 0, count: 0 }));
  const stockTrend = monthList.map((m) => ({ ...m, receive: 0, issue: 0 }));

  // Sales: issued invoices by invoice date.
  const productSales = {};
  invoices.forEach((inv) => {
    const d = toDate(inv.invdate);
    if (!d) return;
    const k = idx[monthKey(d)];
    if (k === undefined) return;
    sales[k].total += num(inv.total);
    sales[k].count += 1;
    (inv.items || []).forEach((it) => {
      const name = it.productName || it.productCode || '—';
      productSales[name] = productSales[name] || { label: name, value: 0, qty: 0 };
      productSales[name].value += num(it.amount);
      productSales[name].qty += num(it.qty);
    });
  });

  // Cash collection: receipts by receipt date, and by payment method over the window.
  const methodTotals = {};
  receipts.forEach((rc) => {
    const amount = num(rc.receivedAmount ?? rc.total);
    const d = toDate(rc.rcdate);
    if (!d) return;
    const k = idx[monthKey(d)];
    if (k === undefined) return;
    cash[k].total += amount;
    cash[k].count += 1;
    const method = rc.method || 'cash';
    methodTotals[method] = (methodTotals[method] || 0) + amount;
  });

  // Receivables: unpaid invoices, aged by days past due date (falls back to invoice date).
  const unpaid = invoices.filter((inv) => inv.status !== 'paid');
  const aging = AGING_BUCKETS.map((b) => ({ ...b, total: 0, count: 0 }));
  unpaid.forEach((inv) => {
    const due = toDate(inv.dueDate) || toDate(inv.invdate) || today;
    const daysPast = Math.floor((today - due) / DAY);
    const b = aging.find((x) => daysPast >= x.min && daysPast <= x.max) || aging[0];
    b.total += num(inv.total);
    b.count += 1;
  });
  const receivablesTotal = unpaid.reduce((s, inv) => s + num(inv.total), 0);
  const overdue = aging.slice(1);
  const overdueTotal = overdue.reduce((s, b) => s + b.total, 0);
  const overdueCount = overdue.reduce((s, b) => s + b.count, 0);

  // Stock: movements in the window (receive/issue), and last-30-day activity by type.
  const last30 = new Date(today.getTime() - 30 * DAY);
  const movementsByType = {};
  stockMovements.forEach((mv) => {
    const d = toDate(mv.date) || toDate(mv.createdAt);
    if (!d) return;
    const k = idx[monthKey(d)];
    const qty = num(mv.qty);
    if (k !== undefined && (mv.type === 'receive' || mv.type === 'issue')) stockTrend[k][mv.type] += qty;
    if (d >= last30) {
      const t = mv.type || 'other';
      movementsByType[t] = movementsByType[t] || { label: t, count: 0, qty: 0 };
      movementsByType[t].count += 1;
      movementsByType[t].qty += qty;
    }
  });
  const stockValue = products.reduce((s, p) => s + num(p.onHand) * num(p.cost), 0);
  const lowStock = products
    .filter((p) => num(p.onHand) <= LOW_STOCK_LEVEL)
    .sort((a, b) => num(a.onHand) - num(b.onHand));
  const outOfStock = products.filter((p) => num(p.onHand) <= 0).length;

  const salesThisMonth = sales[sales.length - 1].total;
  const cashThisMonth = cash[cash.length - 1].total;

  return {
    months: monthList,
    kpis: {
      salesThisMonth,
      cashThisMonth,
      receivablesTotal,
      receivablesCount: unpaid.length,
      overdueTotal,
      overdueCount,
      stockValue,
      lowStockCount: lowStock.length,
      outOfStock,
      salesOrderPending: salesOrders.filter((so) => so.status === 'partial' || so.status === 'draft').length,
      deliveryPending: deliveryNotes.filter((d) => d.status !== 'issued').length,
    },
    sales,
    cash,
    cashByMethod: Object.entries(methodTotals)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value),
    aging,
    stockTrend,
    movementsByType: Object.values(movementsByType),
    lowStock: lowStock.slice(0, 8),
    topProducts: Object.values(productSales).sort((a, b) => b.value - a.value).slice(0, 5),
    recentInvoices: invoices.slice(0, 8),
    recentReceipts: receipts.slice(0, 8),
  };
}
