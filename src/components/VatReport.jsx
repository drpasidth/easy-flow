import React, { useMemo, useState } from 'react';
import { outputVatRows, inputVatRows, vatTotals, exportVatReportExcel, printVatReportPdf } from '../utils/vatReport';
import { buildRdPrepVatDetail, downloadRdPrepFile } from '../utils/rdPrep';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad2 = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

// kind: 'output' = ภาษีขาย (invoices, credit/debit notes); 'input' = ภาษีซื้อ (purchase bills).
export default function VatReport({ kind, invoices = [], creditDebitNotes = [], bills = [], contacts = [], companies = [] }) {
  const now = new Date();
  const [from, setFrom] = useState(`${now.getFullYear()}-01-01`);
  const [to, setTo] = useState(todayISO());
  const invalid = !from || !to || from > to;

  const rows = useMemo(() => {
    if (invalid) return [];
    return kind === 'output'
      ? outputVatRows({ invoices, creditDebitNotes, from, to })
      : inputVatRows({ bills, contacts, from, to });
  }, [kind, invoices, creditDebitNotes, bills, contacts, from, to, invalid]);
  const totals = useMemo(() => vatTotals(rows), [rows]);

  const isOutput = kind === 'output';
  const title = isOutput ? 'Output VAT Report (รายงานภาษีขาย)' : 'Input VAT Report (รายงานภาษีซื้อ)';
  const nameLabel = isOutput ? 'Customer' : 'Supplier';
  const year = now.getFullYear();
  const setRange = (f, t) => { setFrom(f); setTo(t); };

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="page-title">{title}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => printVatReportPdf({ kind, rows, from, to, company: companies[0] || {} })}
            disabled={invalid || rows.length === 0}
            title="เปิดหน้าพิมพ์ แล้วเลือก Save as PDF"
          >
            Print PDF
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            title="ใบแนบสำหรับนำเข้าโปรแกรม RD Prep (ตัวคั่น |)"
            onClick={() => downloadRdPrepFile(
              `rdprep_${isOutput ? 'sales' : 'purchase'}_vat_${from}_${to}.txt`,
              buildRdPrepVatDetail(rows, kind),
            )}
            disabled={invalid || rows.length === 0}
          >
            RD Prep (.txt)
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => exportVatReportExcel({ kind, rows, from, to })}
            disabled={invalid || rows.length === 0}
          >
            Export Excel
          </button>
        </div>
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
          <button className="btn btn-sm btn-outline" onClick={() => setRange(`${year}-${pad2(now.getMonth() + 1)}-01`, todayISO())}>This month</button>
        </div>
        {invalid && <div style={{ color: '#dc2626', fontSize: 13 }}>"From" must be on or before "To".</div>}
      </div>

      {!invalid && (
        <div className="card">
          <div className="stats-grid" style={{ marginBottom: 16 }}>
            <div className="stat-card"><div className="stat-value">{totals.count}</div><div className="stat-label">Documents</div></div>
            <div className="stat-card"><div className="stat-value">{money(totals.base)}</div><div className="stat-label">Amount excl. VAT</div></div>
            <div className="stat-card"><div className="stat-value">{money(totals.vat)}</div><div className="stat-label">{isOutput ? 'Output VAT (ภาษีขาย)' : 'Input VAT (ภาษีซื้อ)'}</div></div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Document Type</th>
                  <th>Document No.</th>
                  <th>{nameLabel}</th>
                  <th>Tax ID</th>
                  <th className="text-end">Amount excl. VAT</th>
                  <th className="text-end">VAT</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-muted">No documents in this date range</td></tr>
                )}
                {rows.map((r, i) => (
                  <tr key={`${r.docType}-${r.docNo}-${i}`}>
                    <td>{r.date}</td>
                    <td>{r.docType}</td>
                    <td>{r.docNo || '—'}</td>
                    <td>{r.name || '—'}</td>
                    <td>{r.taxId || '—'}</td>
                    <td className="text-end">{money(r.base)}</td>
                    <td className="text-end">{money(r.vat)}</td>
                  </tr>
                ))}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="fw-semibold">
                    <td colSpan={5} className="text-end">Total</td>
                    <td className="text-end">{money(totals.base)}</td>
                    <td className="text-end">{money(totals.vat)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {isOutput && (
            <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
              Includes non-cancelled invoices. Credit notes are shown as negative amounts, debit notes as positive.
            </div>
          )}
          {!isOutput && (
            <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
              Includes purchase bills created from posted purchase journals (by bill date).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
