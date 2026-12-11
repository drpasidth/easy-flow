import React, { useMemo, useState } from 'react';

// Sales History: monthly reports built from sales orders and quotations,
// filtered by a date range (from / to).
// Charts are plain SVG so no extra library is needed.

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const dateOnly = (d) => (d ? String(d).slice(0, 10) : '');
const monthKey = (d) => dateOnly(d).slice(0, 7); // 'YYYY-MM'

// Build the list of months (YYYY-MM) from start to end, inclusive.
function buildPeriods(from, to) {
  if (!from || !to || from > to) return [];
  const out = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const endKey = to.slice(0, 7);
  while (true) {
    const key = `${y}-${pad2(m)}`;
    out.push({ key, label: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}` });
    if (key >= endKey || out.length > 240) break;
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

// ---------- Simple SVG charts ----------

function BarChart({ labels, values, format = money, color = '#7c3aed', height = 240 }) {
  const W = 760; const H = height; const pad = { l: 56, r: 12, t: 16, b: 32 };
  const max = Math.max(...values, 0) || 1;
  const innerW = W - pad.l - pad.r; const innerH = H - pad.t - pad.b;
  const slot = innerW / Math.max(labels.length, 1);
  const barW = Math.max(slot * 0.6, 1);
  const showEvery = labels.length > 18 ? Math.ceil(labels.length / 18) : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = pad.t + innerH * (1 - f);
        return (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#e5e7eb" />
            <text x={pad.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#6b7280">{format(max * f)}</text>
          </g>
        );
      })}
      {values.map((v, i) => {
        const h = (v / max) * innerH;
        const x = pad.l + i * slot + (slot - barW) / 2;
        return (
          <g key={i}>
            <rect x={x} y={pad.t + innerH - h} width={barW} height={h} fill={color} rx="3">
              <title>{`${labels[i]}: ${format(v)}`}</title>
            </rect>
            {i % showEvery === 0 && (
              <text x={x + barW / 2} y={H - 12} textAnchor="middle" fontSize="11" fill="#374151">{labels[i]}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function LineChart({ labels, values, format = (v) => `${v.toFixed(1)}%`, color = '#059669', height = 240 }) {
  const W = 760; const H = height; const pad = { l: 56, r: 12, t: 16, b: 32 };
  const max = Math.max(100, ...values);
  const innerW = W - pad.l - pad.r; const innerH = H - pad.t - pad.b;
  const step = innerW / Math.max(labels.length - 1, 1);
  const pts = values.map((v, i) => [pad.l + i * step, pad.t + innerH * (1 - v / max)]);
  const showEvery = labels.length > 18 ? Math.ceil(labels.length / 18) : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const y = pad.t + innerH * (1 - f);
        return (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#e5e7eb" />
            <text x={pad.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#6b7280">{format(max * f)}</text>
          </g>
        );
      })}
      <polyline fill="none" stroke={color} strokeWidth="2" points={pts.map((p) => p.join(',')).join(' ')} />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r="4" fill={color}><title>{`${labels[i]}: ${format(values[i])}`}</title></circle>
          {i % showEvery === 0 && (
            <text x={p[0]} y={H - 12} textAnchor="middle" fontSize="11" fill="#374151">{labels[i]}</text>
          )}
        </g>
      ))}
    </svg>
  );
}

// ---------- Main page ----------

export default function SalesHistory({ salesOrders, quotations, formatCurrency }) {
  const now = new Date();
  const [from, setFrom] = useState(`${now.getFullYear()}-01-01`);
  const [to, setTo] = useState(todayISO());
  const [tab, setTab] = useState('sales');
  const [productPeriod, setProductPeriod] = useState('all');

  const setPreset = (f, t) => { setFrom(f); setTo(t); setProductPeriod('all'); };
  const presets = useMemo(() => {
    const y = now.getFullYear();
    const earliest = [...salesOrders.map((s) => dateOnly(s.sodate)), ...quotations.map((q) => dateOnly(q.qtdate))]
      .filter(Boolean).sort()[0] || `${y}-01-01`;
    return {
      thisYear: [`${y}-01-01`, `${y}-12-31`],
      lastYear: [`${y - 1}-01-01`, `${y - 1}-12-31`],
      last12: (() => {
        const d = new Date(now.getFullYear(), now.getMonth() - 11, 1);
        return [`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`, todayISO()];
      })(),
      all: [earliest, todayISO()],
    };
  }, [salesOrders, quotations]);

  const invalid = from && to && from > to;

  // Months inside the range (one bucket per month, across years if needed).
  const periods = useMemo(() => (invalid ? [] : buildPeriods(from, to)), [from, to, invalid]);
  const periodIndex = useMemo(() => {
    const m = new Map();
    periods.forEach((p, i) => m.set(p.key, i));
    return m;
  }, [periods]);
  const labels = periods.map((p) => p.label);

  // Records inside the range. Cancelled sales orders are excluded.
  const soR = useMemo(() => invalid ? [] : salesOrders.filter((so) => {
    const d = dateOnly(so.sodate);
    return d && d >= from && d <= to && so.status !== 'cancelled';
  }), [salesOrders, from, to, invalid]);
  const qtR = useMemo(() => invalid ? [] : quotations.filter((q) => {
    const d = dateOnly(q.qtdate);
    return d && d >= from && d <= to;
  }), [quotations, from, to, invalid]);

  // Monthly sales value and count.
  const salesByPeriod = useMemo(() => {
    const arr = periods.map(() => ({ value: 0, count: 0 }));
    soR.forEach((so) => {
      const i = periodIndex.get(monthKey(so.sodate));
      if (i === undefined) return;
      arr[i].value += Number(so.total || 0);
      arr[i].count += 1;
    });
    return arr;
  }, [soR, periods, periodIndex]);

  // Quotations by month: total, accepted, rejected.
  const qtByPeriod = useMemo(() => {
    const arr = periods.map(() => ({ count: 0, accepted: 0, rejected: 0 }));
    qtR.forEach((q) => {
      const i = periodIndex.get(monthKey(q.qtdate));
      if (i === undefined) return;
      arr[i].count += 1;
      if (q.status === 'accepted') arr[i].accepted += 1;
      if (q.status === 'rejected') arr[i].rejected += 1;
    });
    return arr;
  }, [qtR, periods, periodIndex]);

  const conversionByPeriod = qtByPeriod.map((q) => (q.count ? (q.accepted / q.count) * 100 : 0));

  // Product sales: qty and amount per product per month.
  const productRows = useMemo(() => {
    const map = new Map();
    soR.forEach((so) => {
      const i = periodIndex.get(monthKey(so.sodate));
      if (i === undefined) return;
      (so.items || []).forEach((it) => {
        const key = String(it.productId || it.productName || '-');
        if (!map.has(key)) {
          map.set(key, {
            key, name: it.productName || it.description || key, code: it.productCode || '',
            qty: periods.map(() => 0), amount: periods.map(() => 0), totalQty: 0, totalAmount: 0,
          });
        }
        const row = map.get(key);
        row.qty[i] += Number(it.qty || 0);
        row.amount[i] += Number(it.amount || 0);
        row.totalQty += Number(it.qty || 0);
        row.totalAmount += Number(it.amount || 0);
      });
    });
    return [...map.values()].sort((a, b) => b.totalAmount - a.totalAmount);
  }, [soR, periods, periodIndex]);

  const productChart = productRows.slice(0, 8);

  const totals = {
    sales: salesByPeriod.reduce((s, x) => s + x.value, 0),
    orders: salesByPeriod.reduce((s, x) => s + x.count, 0),
    quotations: qtR.length,
    accepted: qtR.filter((q) => q.status === 'accepted').length,
  };
  const overallConversion = totals.quotations ? (totals.accepted / totals.quotations) * 100 : 0;

  const tabs = [
    ['sales', 'Sales by Month'],
    ['product', 'Product Sales'],
    ['quotations', 'Quotations by Month'],
    ['conversion', 'Conversion Rate'],
  ];

  const fmt = formatCurrency || money;

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Sales History</div>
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
          <button className="btn btn-sm btn-outline" onClick={() => setPreset(...presets.thisYear)}>This year</button>
          <button className="btn btn-sm btn-outline" onClick={() => setPreset(...presets.lastYear)}>Last year</button>
          <button className="btn btn-sm btn-outline" onClick={() => setPreset(...presets.last12)}>Last 12 months</button>
          <button className="btn btn-sm btn-outline" onClick={() => setPreset(...presets.all)}>All</button>
        </div>
        {invalid && <div style={{ color: '#dc2626', fontSize: 13 }}>"From" must be before "To".</div>}
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{fmt(totals.sales)}</div><div className="stat-label">Sales value</div></div>
        <div className="stat-card"><div className="stat-value">{totals.orders}</div><div className="stat-label">Sales orders</div></div>
        <div className="stat-card"><div className="stat-value">{totals.quotations}</div><div className="stat-label">Quotations</div></div>
        <div className="stat-card"><div className="stat-value">{overallConversion.toFixed(1)}%</div><div className="stat-label">Conversion rate</div></div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {tabs.map(([k, label]) => (
            <button key={k} className={`btn btn-sm ${tab === k ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {invalid && <div className="text-muted">Choose a valid date range.</div>}

        {!invalid && tab === 'sales' && (
          <>
            <h3>Sales value by month (THB)</h3>
            <BarChart labels={labels} values={salesByPeriod.map((x) => x.value)} />
            <table className="table" style={{ marginTop: 16 }}>
              <thead><tr><th>Month</th><th className="text-end">Orders</th><th className="text-end">Sales</th></tr></thead>
              <tbody>
                {periods.map((p, i) => (
                  <tr key={p.key}><td>{p.label}</td><td className="text-end">{salesByPeriod[i].count}</td><td className="text-end">{money(salesByPeriod[i].value)}</td></tr>
                ))}
                <tr className="fw-semibold"><td>Total</td><td className="text-end">{totals.orders}</td><td className="text-end">{money(totals.sales)}</td></tr>
              </tbody>
            </table>
          </>
        )}

        {!invalid && tab === 'product' && (
          <>
            <h3>Top products by sales value</h3>
            {productChart.length === 0
              ? <div className="text-muted">No sales in this date range</div>
              : <BarChart labels={productChart.map((p) => p.code || p.name.slice(0, 10))} values={productChart.map((p) => p.totalAmount)} color="#2563eb" />}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '16px 0' }}>
              <label>Month</label>
              <select value={productPeriod} onChange={(e) => setProductPeriod(e.target.value)}>
                <option value="all">All months in range</option>
                {periods.map((p, i) => <option key={p.key} value={i}>{p.label}</option>)}
              </select>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr><th>Code</th><th>Product</th><th className="text-end">Qty</th><th className="text-end">Amount</th></tr>
                </thead>
                <tbody>
                  {productRows.length === 0 && <tr><td colSpan={4} className="text-center text-muted">No product sales</td></tr>}
                  {productRows.map((p) => {
                    const qty = productPeriod === 'all' ? p.totalQty : p.qty[productPeriod];
                    const amt = productPeriod === 'all' ? p.totalAmount : p.amount[productPeriod];
                    return (
                      <tr key={p.key}>
                        <td>{p.code || '-'}</td>
                        <td>{p.name}</td>
                        <td className="text-end">{qty.toLocaleString('en-US')}</td>
                        <td className="text-end">{money(amt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {productRows.length > 0 && (
              <>
                <h3 style={{ marginTop: 16 }}>Monthly amount by product</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr><th>Product</th>{periods.map((p) => <th key={p.key} className="text-end">{p.label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {productRows.map((p) => (
                        <tr key={p.key}>
                          <td>{p.name}</td>
                          {p.amount.map((a, i) => <td key={i} className="text-end">{a ? money(a) : '-'}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}

        {!invalid && tab === 'quotations' && (
          <>
            <h3>Number of quotations by month</h3>
            <BarChart labels={labels} values={qtByPeriod.map((q) => q.count)} format={(v) => Math.round(v).toString()} color="#d97706" />
            <table className="table" style={{ marginTop: 16 }}>
              <thead><tr><th>Month</th><th className="text-end">Quotations</th><th className="text-end">Accepted</th><th className="text-end">Rejected</th></tr></thead>
              <tbody>
                {periods.map((p, i) => (
                  <tr key={p.key}><td>{p.label}</td><td className="text-end">{qtByPeriod[i].count}</td><td className="text-end">{qtByPeriod[i].accepted}</td><td className="text-end">{qtByPeriod[i].rejected}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {!invalid && tab === 'conversion' && (
          <>
            <h3>Conversion rate by month (accepted quotations ÷ quotations)</h3>
            <LineChart labels={labels} values={conversionByPeriod} />
            <table className="table" style={{ marginTop: 16 }}>
              <thead><tr><th>Month</th><th className="text-end">Quotations</th><th className="text-end">Accepted</th><th className="text-end">Rate</th></tr></thead>
              <tbody>
                {periods.map((p, i) => (
                  <tr key={p.key}>
                    <td>{p.label}</td>
                    <td className="text-end">{qtByPeriod[i].count}</td>
                    <td className="text-end">{qtByPeriod[i].accepted}</td>
                    <td className="text-end">{qtByPeriod[i].count ? `${conversionByPeriod[i].toFixed(1)}%` : '-'}</td>
                  </tr>
                ))}
                <tr className="fw-semibold"><td>Range total</td><td className="text-end">{totals.quotations}</td><td className="text-end">{totals.accepted}</td><td className="text-end">{overallConversion.toFixed(1)}%</td></tr>
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
