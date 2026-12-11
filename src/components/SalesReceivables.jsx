import React, { useMemo } from 'react';
import Pagination, { usePagination } from './Pagination';
import { AGING_BUCKETS, toDate } from '../utils/dashboardStats';

// Sales Receivables: invoices not yet paid (no receipt), with aging by days past due date.
// Aging uses the same buckets and rules as the dashboard (due date, falling back to invoice date).

const DAY = 86400000;
const num = (v) => Number(v) || 0;

export default function SalesReceivables({ invoices = [], formatDateTH, formatCurrency }) {
  const today = useMemo(() => toDate(new Date()), []);

  const rows = useMemo(() => invoices
    .filter((inv) => inv.status !== 'paid')
    .map((inv) => {
      const due = toDate(inv.dueDate) || toDate(inv.invdate) || today;
      const daysPast = Math.floor((today - due) / DAY);
      const bucket = AGING_BUCKETS.find((b) => daysPast >= b.min && daysPast <= b.max) || AGING_BUCKETS[0];
      return { inv, due, daysPast, bucket: bucket.label, total: num(inv.total) };
    })
    .sort((a, b) => b.daysPast - a.daysPast), [invoices, today]);

  const total = rows.reduce((s, r) => s + r.total, 0);
  const aging = AGING_BUCKETS.map((b) => {
    const inBucket = rows.filter((r) => r.bucket === b.label);
    return { label: b.label, total: inBucket.reduce((s, r) => s + r.total, 0), count: inBucket.length };
  });
  const overdueTotal = rows.filter((r) => r.daysPast > 0).reduce((s, r) => s + r.total, 0);
  const overdueCount = rows.filter((r) => r.daysPast > 0).length;

  const byCustomer = useMemo(() => {
    const map = {};
    rows.forEach((r) => {
      const name = r.inv.customerName || '—';
      map[name] = map[name] || { name, count: 0, total: 0, overdue: 0 };
      map[name].count += 1;
      map[name].total += r.total;
      if (r.daysPast > 0) map[name].overdue += r.total;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [rows]);

  const pg = usePagination(rows);
  const fmt = (n) => formatCurrency(n);
  const dueText = (r) => (r.inv.dueDate ? formatDateTH(r.inv.dueDate) : '—');

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Sales Receivables (ลูกหนี้การค้า)</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="card">
          <div className="text-muted">Outstanding</div>
          <div style={{ fontSize: '1.4em', fontWeight: 600 }}>{fmt(total)}</div>
          <div className="text-muted">{rows.length} unpaid invoices</div>
        </div>
        <div className="card">
          <div className="text-muted">Overdue</div>
          <div style={{ fontSize: '1.4em', fontWeight: 600, color: overdueTotal > 0 ? '#dc2626' : undefined }}>{fmt(overdueTotal)}</div>
          <div className="text-muted">{overdueCount} past due</div>
        </div>
        <div className="card">
          <div className="text-muted">Customers owing</div>
          <div style={{ fontSize: '1.4em', fontWeight: 600 }}>{byCustomer.length}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Aging</span></div>
        <table className="table">
          <thead>
            <tr>
              {aging.map((a) => <th key={a.label} className="text-end">{a.label}</th>)}
              <th className="text-end">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {aging.map((a) => (
                <td key={a.label} className="text-end">
                  {fmt(a.total)} <span className="text-muted">({a.count})</span>
                </td>
              ))}
              <td className="text-end" style={{ fontWeight: 600 }}>{fmt(total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">By customer</span></div>
        <table className="table">
          <thead>
            <tr>
              <th>Customer</th>
              <th className="text-end">Invoices</th>
              <th className="text-end">Outstanding</th>
              <th className="text-end">Overdue</th>
            </tr>
          </thead>
          <tbody>
            {byCustomer.length === 0 ? (
              <tr><td colSpan={4} className="text-center text-muted">No outstanding receivables</td></tr>
            ) : byCustomer.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td className="text-end">{c.count}</td>
                <td className="text-end">{fmt(c.total)}</td>
                <td className="text-end" style={{ color: c.overdue > 0 ? '#dc2626' : undefined }}>{fmt(c.overdue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <div className="card-header"><span className="card-title">Outstanding invoices</span></div>
        <table className="table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Invoice date</th>
              <th>Due date</th>
              <th>Customer</th>
              <th className="text-end">Amount</th>
              <th className="text-end">Days past due</th>
              <th>Aging</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-muted">No outstanding invoices</td></tr>
            ) : pg.pageItems.map((r) => (
              <tr key={r.inv.id}>
                <td>{r.inv.no}</td>
                <td>{r.inv.invdate ? formatDateTH(r.inv.invdate) : '—'}</td>
                <td>{dueText(r)}</td>
                <td>{r.inv.customerName}</td>
                <td className="text-end">{fmt(r.total)}</td>
                <td className="text-end" style={{ color: r.daysPast > 0 ? '#dc2626' : undefined }}>
                  {r.daysPast > 0 ? r.daysPast : '—'}
                </td>
                <td>{r.bucket}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pg} />
      </div>
    </div>
  );
}
