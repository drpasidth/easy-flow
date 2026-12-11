import React, { useMemo } from 'react';
import { buildDashboardStats, LOW_STOCK_LEVEL } from '../utils/dashboardStats';
import './Dashboard.css';

const COLORS = {
  sales: '#6366f1',
  cash: '#10b981',
  receive: '#10b981',
  issue: '#f59e0b',
  overdue: '#ef4444',
};

const METHOD_LABELS = { cash: 'Cash', transfer: 'Bank transfer', cheque: 'Cheque', credit_card: 'Credit card', qr: 'QR / PromptPay' };
const TYPE_LABELS = { receive: 'Receive', issue: 'Issue', transfer: 'Transfer' };

function Kpi({ label, value, sub, tone }) {
  return (
    <div className={`dash-kpi ${tone ? `dash-kpi-${tone}` : ''}`}>
      <div className="dash-kpi-label">{label}</div>
      <div className="dash-kpi-value">{value}</div>
      {sub && <div className="dash-kpi-sub">{sub}</div>}
    </div>
  );
}

function Panel({ title, action, children, className = '' }) {
  return (
    <div className={`card dash-panel ${className}`}>
      <div className="card-header">
        <span className="card-title">{title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

// Vertical grouped columns. rows: [{key,label,[seriesKey]:number}], series: [{key,name,color}]
function ColumnChart({ rows, series, format }) {
  const max = Math.max(1, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]) || 0)));
  const H = 150;
  return (
    <div className="dash-chart">
      <div className="dash-columns">
        {rows.map((r) => (
          <div key={r.key} className="dash-col">
            <div className="dash-col-bars">
              {series.map((s) => {
                const v = Number(r[s.key]) || 0;
                return (
                  <div
                    key={s.key}
                    className="dash-col-bar"
                    title={`${s.name}: ${format(v)}`}
                    style={{ height: v > 0 ? Math.max(2, (v / max) * H) : 0, background: s.color }}
                  />
                );
              })}
            </div>
            <div className="dash-col-label">{r.label}</div>
          </div>
        ))}
      </div>
      {series.length > 1 && (
        <div className="dash-legend">
          {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}
        </div>
      )}
    </div>
  );
}

// Horizontal bars: items [{label, value, sub?}]
function BarList({ items, format, color, empty = 'No data' }) {
  if (!items.length) return <div className="dash-empty">{empty}</div>;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="dash-hbars">
      {items.map((it) => (
        <div key={it.label} className="dash-hbar">
          <div className="dash-hbar-head">
            <span className="dash-hbar-label" title={it.label}>{it.label}</span>
            <span className="dash-hbar-value">{format(it.value)}{it.sub ? <small> · {it.sub}</small> : null}</span>
          </div>
          <div className="dash-hbar-track">
            <div className="dash-hbar-fill" style={{ width: `${(it.value / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard({ data, formatCurrency, formatDateTH }) {
  const stats = useMemo(() => buildDashboardStats(data, new Date()), [data]);
  const { kpis, months } = stats;
  const fmt = formatCurrency;
  const last = months[months.length - 1];

  const salesRows = stats.sales.map((s) => ({ key: s.key, label: s.label, total: s.total }));
  const cashRows = stats.cash.map((c) => ({ key: c.key, label: c.label, total: c.total }));
  const stockRows = stats.stockTrend.map((s) => ({ key: s.key, label: s.label, receive: s.receive, issue: s.issue }));
  const salesWindowTotal = stats.sales.reduce((s, x) => s + x.total, 0);
  const cashWindowTotal = stats.cash.reduce((s, x) => s + x.total, 0);

  return (
    <div className="page dash">
      <div className="page-title">Dashboard <span className="dash-period">{last.label} · {months[0].label} – {last.label}</span></div>

      {/* KPIs */}
      <div className="dash-kpis">
        <Kpi label={`Sales · ${last.label}`} value={fmt(kpis.salesThisMonth)} sub={`${stats.sales[stats.sales.length - 1].count} invoices`} tone="sales" />
        <Kpi label={`Cash collected · ${last.label}`} value={fmt(kpis.cashThisMonth)} sub={`${stats.cash[stats.cash.length - 1].count} receipts`} tone="cash" />
        <Kpi label="Receivables outstanding" value={fmt(kpis.receivablesTotal)} sub={`${kpis.receivablesCount} unpaid invoices`} />
        <Kpi label="Overdue receivables" value={fmt(kpis.overdueTotal)} sub={`${kpis.overdueCount} past due`} tone={kpis.overdueTotal > 0 ? 'danger' : undefined} />
        <Kpi label="Stock value (cost)" value={fmt(kpis.stockValue)} sub="on-hand × cost" />
        <Kpi label="Low / out of stock" value={`${kpis.lowStockCount}`} sub={`${kpis.outOfStock} out · ≤ ${LOW_STOCK_LEVEL} units`} tone={kpis.lowStockCount > 0 ? 'warn' : undefined} />
      </div>

      {/* Sales + cash trend */}
      <div className="dash-grid-2">
        <Panel title="Sales (last 6 months)" action={<span className="dash-muted">Total {fmt(salesWindowTotal)}</span>}>
          <ColumnChart rows={salesRows} series={[{ key: 'total', name: 'Sales', color: COLORS.sales }]} format={fmt} />
        </Panel>
        <Panel title="Cash collection (last 6 months)" action={<span className="dash-muted">Total {fmt(cashWindowTotal)}</span>}>
          <ColumnChart rows={cashRows} series={[{ key: 'total', name: 'Cash', color: COLORS.cash }]} format={fmt} />
        </Panel>
      </div>

      {/* Receivables + payment methods */}
      <div className="dash-grid-2">
        <Panel title="Receivables aging" action={<span className="dash-muted">{kpis.receivablesCount} invoices · {fmt(kpis.receivablesTotal)}</span>}>
          <BarList
            items={stats.aging.map((b, i) => ({ label: b.label, value: b.total, sub: `${b.count} inv`, color: i === 0 ? COLORS.cash : COLORS.overdue }))}
            format={fmt}
            color={COLORS.overdue}
            empty="No unpaid invoices"
          />
        </Panel>
        <Panel title="Cash by payment method (last 6 months)">
          <BarList
            items={stats.cashByMethod.map((m) => ({ label: METHOD_LABELS[m.label] || m.label, value: m.value }))}
            format={fmt}
            color={COLORS.cash}
            empty="No receipts yet"
          />
        </Panel>
      </div>

      {/* Stock */}
      <div className="dash-grid-2">
        <Panel title="Stock movement (units, last 6 months)">
          <ColumnChart
            rows={stockRows}
            series={[{ key: 'receive', name: 'Received', color: COLORS.receive }, { key: 'issue', name: 'Issued', color: COLORS.issue }]}
            format={(v) => v.toLocaleString('en-US')}
          />
        </Panel>
        <Panel title="Stock activity (last 30 days)">
          <BarList
            items={stats.movementsByType.map((t) => ({ label: TYPE_LABELS[t.label] || t.label, value: t.qty, sub: `${t.count} moves` }))}
            format={(v) => `${v.toLocaleString('en-US')} units`}
            color={COLORS.sales}
            empty="No stock movements in the last 30 days"
          />
        </Panel>
      </div>

      {/* Tables */}
      <div className="dash-grid-3">
        <Panel title="Low / out of stock" className="dash-span-2">
          <table className="table">
            <thead><tr><th>Code</th><th>Product</th><th className="text-end">On hand</th></tr></thead>
            <tbody>
              {stats.lowStock.length === 0 && <tr><td colSpan={3} className="dash-empty">All items above {LOW_STOCK_LEVEL} units</td></tr>}
              {stats.lowStock.map((p) => (
                <tr key={p.id}>
                  <td>{p.code}</td>
                  <td>{p.name}</td>
                  <td className="text-end" style={{ color: Number(p.onHand) <= 0 ? COLORS.overdue : undefined }}>{Number(p.onHand || 0).toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Pending documents">
          <div className="dash-pending">
            <div><span>{kpis.salesOrderPending}</span>Sales orders pending</div>
            <div><span>{kpis.deliveryPending}</span>Delivery notes not issued</div>
            <div><span>{kpis.receivablesCount}</span>Invoices awaiting payment</div>
          </div>
        </Panel>
      </div>

      <div className="dash-grid-2">
        <Panel title="Top products (last 6 months)">
          <BarList items={stats.topProducts} format={fmt} color={COLORS.sales} empty="No sales yet" />
        </Panel>
        <Panel title="Recent invoices">
          <table className="table">
            <thead><tr><th>No.</th><th>Date</th><th>Customer</th><th className="text-end">Total</th><th>Status</th></tr></thead>
            <tbody>
              {stats.recentInvoices.length === 0 && <tr><td colSpan={5} className="dash-empty">No invoices yet</td></tr>}
              {stats.recentInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.no}</td>
                  <td>{formatDateTH(inv.invdate)}</td>
                  <td>{inv.customerName}</td>
                  <td className="text-end">{fmt(inv.total)}</td>
                  <td>{inv.status === 'paid' ? 'Paid' : 'Unpaid'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <Panel title="Recent receipts">
        <table className="table">
          <thead><tr><th>No.</th><th>Date</th><th>Invoice</th><th>Customer</th><th>Method</th><th className="text-end">Received</th></tr></thead>
          <tbody>
            {stats.recentReceipts.length === 0 && <tr><td colSpan={6} className="dash-empty">No receipts yet</td></tr>}
            {stats.recentReceipts.map((rc) => (
              <tr key={rc.id}>
                <td>{rc.no}</td>
                <td>{formatDateTH(rc.rcdate)}</td>
                <td>{rc.invoiceNo}</td>
                <td>{rc.customerName}</td>
                <td>{METHOD_LABELS[rc.method] || rc.method || 'Cash'}</td>
                <td className="text-end">{fmt(rc.receivedAmount ?? rc.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
