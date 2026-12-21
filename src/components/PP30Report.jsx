import React, { useMemo, useState } from 'react';
import { pp30Summary, exportPp30Excel } from '../utils/pp30';
import { buildRdPrepSummary, downloadRdPrepFile } from '../utils/rdPrep';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

// ภ.พ.30 summary for one tax month, laid out like the form lines, with the attachment detail behind it.
export default function PP30Report({ invoices = [], creditDebitNotes = [], bills = [], contacts = [], companies = [] }) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const company = companies[0] || {};

  const summary = useMemo(
    () => pp30Summary({ invoices, creditDebitNotes, bills, contacts, year, month, company }),
    [invoices, creditDebitNotes, bills, contacts, year, month, company],
  );

  const warnings = [];
  if (!/^\d{13}$/.test(summary.company.taxId)) warnings.push('เลขประจำตัวผู้เสียภาษีของบริษัทยังไม่ครบ 13 หลัก (กรอกใน Company Settings)');
  if (summary.purchaseRows.length > 0) warnings.push('ภาษีซื้อใช้เลขที่ JV แทนเลขที่ใบกำกับภาษีของผู้ขาย และยังไม่มีเลขประจำตัวผู้เสียภาษีของผู้ขาย ต้องแก้ก่อนยื่น');
  const missingCustTax = summary.salesRows.filter((r) => !r.taxId).length;
  if (missingCustTax > 0) warnings.push(`มีใบกำกับภาษีขาย ${missingCustTax} รายการที่ไม่มีเลขประจำตัวผู้เสียภาษีของลูกค้า`);

  const years = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 1; y += 1) years.push(y);

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="page-title">ภ.พ.30 — สรุปยอดภาษีมูลค่าเพิ่ม</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            title="ไฟล์ .txt สำหรับนำเข้าโปรแกรม RD Prep (ตัวคั่น |)"
            onClick={() => downloadRdPrepFile('vat_summary_rd_prep.txt', buildRdPrepSummary(summary))}
          >
            RD Prep (.txt)
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => exportPp30Excel(summary)}>
            Export Excel
          </button>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>เดือนภาษี</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>ปี (พ.ศ.)</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => <option key={y} value={y}>{y + 543}</option>)}
          </select>
        </div>
        <div style={{ fontSize: 13 }}>
          <div><strong>{summary.company.name || '—'}</strong></div>
          <div>เลขประจำตัวผู้เสียภาษี: {summary.company.taxId || '—'}</div>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="card" style={{ borderLeft: '4px solid #f59e0b', marginBottom: 16 }}>
          <strong>ตรวจก่อนยื่น</strong>
          <ul style={{ margin: '6px 0 0 18px' }}>
            {warnings.map((w) => <li key={w} style={{ fontSize: 13 }}>{w}</li>)}
          </ul>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>รายการ (ตามแบบ ภ.พ.30)</th>
              <th className="text-end">จำนวนเงิน (บาท)</th>
            </tr>
          </thead>
          <tbody>
            {summary.lines.map((l) => (
              <tr key={l.key} className={l.key === 'netVat' ? 'fw-semibold' : ''}>
                <td>{l.label}</td>
                <td className="text-end">{money(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
          ช่วงวันที่ {summary.period.from} ถึง {summary.period.to} · เอกสารขาย {summary.counts.sales} รายการ · เอกสารซื้อ {summary.counts.purchases} รายการ.
          ยอดขายที่เสียภาษี 0% และยอดที่ได้รับยกเว้นยังไม่มีการบันทึกในระบบ จึงแสดงเป็น 0.00
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="fw-semibold" style={{ marginBottom: 8 }}>ใบแนบ ภ.พ.30 — ภาษีขาย ({summary.salesRows.length})</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr><th>วันที่</th><th>ประเภท</th><th>เลขที่</th><th>ลูกค้า</th><th>เลขผู้เสียภาษี</th><th className="text-end">ยอดขาย</th><th className="text-end">ภาษีขาย</th></tr>
            </thead>
            <tbody>
              {summary.salesRows.length === 0 && <tr><td colSpan={7} className="text-center text-muted">ไม่มีรายการ</td></tr>}
              {summary.salesRows.map((r, i) => (
                <tr key={`s-${r.docNo}-${i}`}>
                  <td>{r.date}</td><td>{r.docType}</td><td>{r.docNo || '—'}</td><td>{r.name || '—'}</td><td>{r.taxId || '—'}</td>
                  <td className="text-end">{money(r.base)}</td><td className="text-end">{money(r.vat)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="fw-semibold" style={{ marginBottom: 8 }}>ใบแนบ ภ.พ.30 — ภาษีซื้อ ({summary.purchaseRows.length})</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr><th>วันที่</th><th>ประเภท</th><th>เลขที่</th><th>ผู้ขาย</th><th>เลขผู้เสียภาษี</th><th className="text-end">ยอดซื้อ</th><th className="text-end">ภาษีซื้อ</th></tr>
            </thead>
            <tbody>
              {summary.purchaseRows.length === 0 && <tr><td colSpan={7} className="text-center text-muted">ไม่มีรายการ</td></tr>}
              {summary.purchaseRows.map((r, i) => (
                <tr key={`p-${r.docNo}-${i}`}>
                  <td>{r.date}</td><td>{r.docType}</td><td>{r.docNo || '—'}</td><td>{r.name || '—'}</td><td>{r.taxId || '—'}</td>
                  <td className="text-end">{money(r.base)}</td><td className="text-end">{money(r.vat)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
