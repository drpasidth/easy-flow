import React, { useMemo, useState } from 'react';
import {
  filterSales, salesSummary, salesByMonth, salesByProduct, salesBySalesperson, salesByCustomer, exportSalesReportExcel,
} from '../utils/salesReport';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const pct = (n) => `${Number(n || 0).toFixed(1)}%`;

// A table row with a small share bar in the last column.
function ShareBar({ value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
      <div style={{ width: 120, height: 8, background: '#ede9fe', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(value, 100)}%`, height: '100%', background: '#7c3aed' }} />
      </div>
      <span style={{ minWidth: 52, textAlign: 'right' }}>{pct(value)}</span>
    </div>
  );
}

// Simple SVG vertical bar chart. items: [{ label, value }].
function BarChart({ items, height = 220, color = '#7c3aed', format = money }) {
  if (!items.length) return <div className="text-muted">No data</div>;
  const W = Math.max(480, items.length * 56);
  const H = height;
  const pad = { top: 20, right: 12, bottom: 56, left: 12 };
  const innerH = H - pad.top - pad.bottom;
  const innerW = W - pad.left - pad.right;
  const max = Math.max(...items.map((i) => i.value), 0) || 1;
  const slot = innerW / items.length;
  const barW = Math.min(40, slot * 0.6);
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg width={W} height={H} role="img" aria-label="Bar chart" style={{ display: 'block' }}>
        <line x1={pad.left} x2={W - pad.right} y1={H - pad.bottom} y2={H - pad.bottom} stroke="#d1d5db" />
        {items.map((it, i) => {
          const h = (it.value / max) * innerH;
          const x = pad.left + i * slot + (slot - barW) / 2;
          const y = H - pad.bottom - h;
          return (
            <g key={`${it.label}-${i}`}>
              <rect x={x} y={y} width={barW} height={Math.max(h, 0)} fill={color} rx={3}>
                <title>{`${it.label}: ${format(it.value)}`}</title>
              </rect>
              <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize={11} fill="#374151">
                {it.value ? format(it.value) : ''}
              </text>
              <text x={x + barW / 2} y={H - pad.bottom + 14} textAnchor="end" fontSize={11} fill="#374151"
                transform={`rotate(-35 ${x + barW / 2} ${H - pad.bottom + 14})`}>
                {String(it.label).length > 18 ? `${String(it.label).slice(0, 17)}…` : it.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      <div style={{ overflowX: 'auto' }}>{children}</div>
    </div>
  );
}

export default function SalesReport({ invoices }) {
  const now = new Date();
  const [from, setFrom] = useState(`${now.getFullYear()}-01-01`);
  const [to, setTo] = useState(todayISO());
  const invalid = !from || !to || from > to;

  const list = useMemo(() => (invalid ? [] : filterSales(invoices, from, to)), [invoices, from, to, invalid]);
  const summary = useMemo(() => salesSummary(list), [list]);
  const months = useMemo(() => salesByMonth(list), [list]);
  const products = useMemo(() => salesByProduct(list), [list]);
  const customers = useMemo(() => salesByCustomer(list), [list]);
  const salespeople = useMemo(() => salesBySalesperson(list), [list]);
  const maxMonth = Math.max(...months.map((m) => m.total), 0) || 1;

  const year = now.getFullYear();
  const setRange = (f, t) => { setFrom(f); setTo(t); };
  const setAll = () => {
    const dates = (invoices || []).map((s) => String(s.invdate || '').slice(0, 10)).filter(Boolean).sort();
    setRange(dates[0] || `${year}-01-01`, todayISO());
  };

  const onExcel = () => exportSalesReportExcel({ list, from, to });

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="page-title">Sales Report</div>
        <button type="button" className="btn btn-outline btn-sm" onClick={onExcel} disabled={invalid || list.length === 0}>
          Export Excel
        </button>
      </div>

      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>From</label>
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>To</label>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-outline" onClick={() => setRange(`${year}-01-01`, `${year}-12-31`)}>This year</button>
          <button className="btn btn-sm btn-outline" onClick={() => setRange(`${year - 1}-01-01`, `${year - 1}-12-31`)}>Last year</button>
          <button className="btn btn-sm btn-outline" onClick={setAll}>All</button>
        </div>
        {invalid && <div style={{ color: '#dc2626', fontSize: 13 }}>"From" must be on or before "To".</div>}
      </div>

      {!invalid && (
        <>
          <Section title="1. Sales Summary">
            <div className="stats-grid">
              <div className="stat-card"><div className="stat-value">{summary.orders}</div><div className="stat-label">Invoices</div></div>
              <div className="stat-card"><div className="stat-value">{summary.customers}</div><div className="stat-label">Customers</div></div>
              <div className="stat-card"><div className="stat-value">{summary.qty.toLocaleString('en-US')}</div><div className="stat-label">Quantity sold</div></div>
              <div className="stat-card"><div className="stat-value">{money(summary.total)}</div><div className="stat-label">Total (incl. VAT)</div></div>
              <div className="stat-card"><div className="stat-value">{money(summary.average)}</div><div className="stat-label">Average order</div></div>
            </div>
            <table className="table" style={{ marginTop: 16, maxWidth: 480 }}>
              <tbody>
                <tr><td>Subtotal (excl. VAT)</td><td className="text-end">{money(summary.subtotal)}</td></tr>
                <tr><td>VAT</td><td className="text-end">{money(summary.vat)}</td></tr>
                <tr className="fw-semibold"><td>Total (incl. VAT)</td><td className="text-end">{money(summary.total)}</td></tr>
              </tbody>
            </table>
            {Object.keys(summary.statusCounts).length > 0 && (
              <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {Object.entries(summary.statusCounts).map(([status, n]) => (
                  <span key={status} className="badge badge-confirmed">{status}: {n}</span>
                ))}
              </div>
            )}
          </Section>

          <Section title="Charts">
            <div style={{ display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
              <div>
                <h4 style={{ margin: '0 0 8px' }}>Total sales by month</h4>
                <BarChart items={months.map((m) => ({ label: m.key, value: m.total }))} />
              </div>
              <div>
                <h4 style={{ margin: '0 0 8px' }}>Top 10 products by amount</h4>
                <BarChart
                  items={products.slice(0, 10).map((p) => ({ label: p.code || p.name, value: p.amount }))}
                  color="#0ea5e9"
                />
              </div>
              <div>
                <h4 style={{ margin: '0 0 8px' }}>Top 10 customers by total</h4>
                <BarChart
                  items={customers.slice(0, 10).map((c) => ({ label: c.name, value: c.total }))}
                  color="#10b981"
                />
              </div>
            </div>
          </Section>

          <Section title="2. Sales by Month">
            {months.length === 0 ? <div className="text-muted">No sales in this date range</div> : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="text-end">Orders</th>
                    <th className="text-end">Subtotal</th>
                    <th className="text-end">VAT</th>
                    <th className="text-end">Total</th>
                    <th style={{ width: 180 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.key}>
                      <td>{m.key}</td>
                      <td className="text-end">{m.orders}</td>
                      <td className="text-end">{money(m.subtotal)}</td>
                      <td className="text-end">{money(m.vat)}</td>
                      <td className="text-end">{money(m.total)}</td>
                      <td>
                        <div style={{ height: 8, width: `${(m.total / maxMonth) * 100}%`, background: '#7c3aed', borderRadius: 4 }} />
                      </td>
                    </tr>
                  ))}
                  <tr className="fw-semibold">
                    <td>Total</td>
                    <td className="text-end">{summary.orders}</td>
                    <td className="text-end">{money(summary.subtotal)}</td>
                    <td className="text-end">{money(summary.vat)}</td>
                    <td className="text-end">{money(summary.total)}</td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            )}
          </Section>

          <Section title="3. Sales by Product">
            {products.length === 0 ? <div className="text-muted">No product sales in this date range</div> : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Product</th>
                    <th>Unit</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.key}>
                      <td>{p.code || '-'}</td>
                      <td>{p.name}</td>
                      <td>{p.unit}</td>
                      <td className="text-end">{p.qty.toLocaleString('en-US')}</td>
                      <td className="text-end">{money(p.amount)}</td>
                      <td><ShareBar value={p.share} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>Amount is per line, before order-level discounts.</div>
          </Section>

          <Section title="4. Sales by Customer">
            <GroupTable rows={customers} label="Customer" />
          </Section>

          <Section title="5. Sales by Salesperson">
            <GroupTable rows={salespeople} label="Salesperson" />
          </Section>
        </>
      )}
    </div>
  );
}

function GroupTable({ rows, label }) {
  if (rows.length === 0) return <div className="text-muted">No sales in this date range</div>;
  return (
    <table className="table">
      <thead>
        <tr>
          <th>{label}</th>
          <th className="text-end">Orders</th>
          <th className="text-end">Total</th>
          <th className="text-end">Share</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <td>{r.name}</td>
            <td className="text-end">{r.orders}</td>
            <td className="text-end">{money(r.total)}</td>
            <td><ShareBar value={r.share} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
