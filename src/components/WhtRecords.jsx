import React, { useState } from 'react';
import { ArrowLeft, Plus, Printer, Edit, Trash2, Save } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import {
  WHT_INCOME_TYPES, WHT_FORMS, WHT_CONDITIONS, incomeTypeOf, whtAmountOf,
} from '../utils/wht';
import { WHT_LAYOUT, WHT_PAGE_W, WHT_PAGE_H, whtRowOf } from '../utils/whtCertLayout';
import './PrintDocuments.css';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const blankRecord = () => ({
  id: null, sourceId: '', sourceNo: '', formType: 'pnd3', payeeName: '', payeeTaxId: '', payeeAddress: '',
  payDate: todayISO(), incomeType: '2', incomeDesc: '', amountPaid: '', rate: 3, taxWithheld: 0,
  condition: '1', certNo: '', note: '',
});

// Tax > WHT: manual entry form for หัก ณ ที่จ่าย, the list, and the certificate print.
// WHT lines created from Payment Orders also appear here (sourceNo = payment order no).
export default function WhtRecords({ records = [], company = {}, formatDateTH, onSave, onDelete, canCreate = true, canEdit = true, canDelete = true }) {
  const [editing, setEditing] = useState(null); // null = list, object = form
  const [printing, setPrinting] = useState(null); // array of records to print as certificates
  const [month, setMonth] = useState(''); // YYYY-MM filter, '' = all

  if (printing) {
    return (
      <WhtCertificatePrint
        records={printing}
        company={company}
        formatDateTH={formatDateTH}
        onBack={() => setPrinting(null)}
      />
    );
  }

  if (editing) {
    return (
      <WhtForm
        record={editing.id ? editing : null}
        onCancel={() => setEditing(null)}
        onSave={(rec) => { onSave(rec); setEditing(null); }}
      />
    );
  }

  const shown = records
    .filter((r) => !month || String(r.payDate || '').startsWith(month))
    .slice()
    .sort((a, b) => String(b.payDate || '').localeCompare(String(a.payDate || '')));
  const totalWht = shown.reduce((s, r) => s + (Number(r.taxWithheld) || 0), 0);
  const totalPaid = shown.reduce((s, r) => s + (Number(r.amountPaid) || 0), 0);

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div className="page-title">หัก ณ ที่จ่าย (Withholding Tax)</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span>เดือนที่จ่าย</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          {canCreate && <button className="btn btn-primary" onClick={() => setEditing(blankRecord())}><Plus size={16} /> เพิ่มรายการหัก ณ ที่จ่าย</button>}
        </div>
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>วันที่จ่าย</th>
              <th>แบบ</th>
              <th>ผู้รับเงิน</th>
              <th>เลขผู้เสียภาษี</th>
              <th>ประเภทเงินได้</th>
              <th className="text-end">จำนวนเงินที่จ่าย</th>
              <th className="text-end">อัตรา %</th>
              <th className="text-end">ภาษีที่หัก</th>
              <th>อ้างอิง</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={10} className="text-center text-muted">ยังไม่มีรายการหัก ณ ที่จ่าย</td></tr>
            )}
            {shown.map((r) => (
              <tr key={r.id}>
                <td>{r.payDate ? formatDateTH(r.payDate) : '—'}</td>
                <td>{WHT_FORMS[r.formType]?.split(' ')[0] || r.formType}</td>
                <td>{r.payeeName}</td>
                <td>{r.payeeTaxId || '—'}</td>
                <td>{incomeTypeOf(r.incomeType) ? `ข้อ ${r.incomeType}` : '—'}</td>
                <td className="text-end">{money(r.amountPaid)}</td>
                <td className="text-end">{Number(r.rate || 0)}</td>
                <td className="text-end">{money(r.taxWithheld)}</td>
                <td>{r.sourceNo || r.certNo || '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn btn-outline btn-sm" title="พิมพ์หนังสือรับรอง" onClick={() => setPrinting([r])}><Printer size={14} /></button>{' '}
                  {canEdit && !r.sourceId && <button className="btn btn-outline btn-sm" title="แก้ไข" onClick={() => setEditing(r)}><Edit size={14} /></button>}{' '}
                  {canDelete && <button className="btn btn-outline btn-sm" title="ลบ" style={{ color: '#dc2626' }} onClick={() => { if (window.confirm('ลบรายการหัก ณ ที่จ่ายนี้?')) onDelete(r.id); }}><Trash2 size={14} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
          {shown.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={5} className="text-end"><b>รวม</b></td>
                <td className="text-end"><b>{money(totalPaid)}</b></td>
                <td />
                <td className="text-end"><b>{money(totalWht)}</b></td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
        {shown.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-outline btn-sm" onClick={() => setPrinting(shown)}><Printer size={14} /> พิมพ์หนังสือรับรองทั้งหมดในรายการ</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Manual entry form. Tax withheld = amount paid x rate; the user can still edit the rate.
function WhtForm({ record, onSave, onCancel }) {
  const [form, setForm] = useState(() => (record ? { ...record, amountPaid: String(record.amountPaid ?? '') } : blankRecord()));
  const [error, setError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const pickIncome = (code) => {
    const t = incomeTypeOf(code);
    set({ incomeType: code, rate: t ? t.rate : form.rate });
  };
  const paid = Number(form.amountPaid) || 0;
  const withheld = whtAmountOf(paid, form.rate);

  const save = () => {
    if (!form.payeeName.trim()) return setError('กรุณากรอกชื่อผู้รับเงิน');
    if (!form.payDate) return setError('กรุณาระบุวันที่จ่ายเงิน');
    if (!(paid > 0)) return setError('กรุณาระบุจำนวนเงินที่จ่าย (มากกว่า 0)');
    const rate = Number(form.rate);
    if (!(rate >= 0 && rate <= 100)) return setError('อัตราภาษีต้องอยู่ระหว่าง 0–100');
    if (!incomeTypeOf(form.incomeType)) return setError('กรุณาเลือกประเภทเงินได้');
    setError('');
    onSave({
      ...form,
      id: form.id || String(Date.now()),
      payeeTaxId: form.payeeTaxId.replace(/\s/g, ''),
      amountPaid: paid,
      rate,
      taxWithheld: withheld,
    });
  };

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">{record ? 'แก้ไขรายการหัก ณ ที่จ่าย' : 'แบบฟอร์มกรอกรายการหัก ณ ที่จ่าย'}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}><ArrowLeft size={16} /> กลับ</button>
          <button className="btn btn-success" onClick={save}><Save size={16} /> บันทึก</button>
        </div>
      </div>
      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}
      {form.sourceId && (
        <div className="card" style={{ marginBottom: 12 }}>
          รายการนี้สร้างจากใบสั่งจ่าย {form.sourceNo} — แก้ไขได้ที่เมนูใบสั่งจ่าย
        </div>
      )}
      <div className="card">
        <div className="row-2">
          <div className="col">
            <label>แบบยื่น</label>
            <select value={form.formType} onChange={(e) => set({ formType: e.target.value })}>
              {Object.entries(WHT_FORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="col">
            <label>วันที่จ่ายเงิน</label>
            <input type="date" value={form.payDate} onChange={(e) => set({ payDate: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ชื่อผู้รับเงิน (ผู้ถูกหัก)</label>
            <input value={form.payeeName} onChange={(e) => set({ payeeName: e.target.value })} />
          </div>
          <div className="col">
            <label>เลขประจำตัวผู้เสียภาษี 13 หลัก</label>
            <input value={form.payeeTaxId} onChange={(e) => set({ payeeTaxId: e.target.value })} maxLength={17} />
          </div>
        </div>
        <div className="col" style={{ marginTop: 12 }}>
          <label>ที่อยู่ผู้รับเงิน</label>
          <textarea rows={2} value={form.payeeAddress} onChange={(e) => set({ payeeAddress: e.target.value })} />
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ประเภทเงินได้ (50 ทวิ)</label>
            <select value={form.incomeType} onChange={(e) => pickIncome(e.target.value)}>
              {WHT_INCOME_TYPES.map((t) => <option key={t.code} value={t.code}>ข้อ {t.code}: {t.label}</option>)}
            </select>
          </div>
          <div className="col">
            <label>รายละเอียดการจ่าย</label>
            <input value={form.incomeDesc} onChange={(e) => set({ incomeDesc: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>จำนวนเงินที่จ่าย (บาท)</label>
            <input type="number" step="0.01" min="0" value={form.amountPaid} onChange={(e) => set({ amountPaid: e.target.value })} />
          </div>
          <div className="col">
            <label>อัตราภาษี (%)</label>
            <input type="number" step="0.01" min="0" max="100" value={form.rate} onChange={(e) => set({ rate: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ภาษีที่หัก (บาท)</label>
            <input value={money(withheld)} readOnly />
          </div>
          <div className="col">
            <label>เงื่อนไขการหักภาษี</label>
            <select value={form.condition} onChange={(e) => set({ condition: e.target.value })}>
              {Object.entries(WHT_CONDITIONS).map(([k, v]) => <option key={k} value={k}>{k}. {v}</option>)}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>เลขที่หนังสือรับรอง (ถ้ามี)</label>
            <input value={form.certNo} onChange={(e) => set({ certNo: e.target.value })} />
          </div>
          <div className="col">
            <label>หมายเหตุ</label>
            <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
        </div>
      </div>
    </div>
  );
}

// 50 ทวิ withholding-tax certificate, printed on the official form (/docs/approve_wh3.pdf).
// The form is the background image public/wht/wht-form-blank.png; values are placed at the
// PDF-point coordinates in utils/whtCertLayout.js. One page per record.
export function WhtCertificatePrint({ records, company = {}, onBack }) {
  return (
    <div>
      <style>{`
        .wht-page { position: relative; width: ${WHT_PAGE_W}pt; height: ${WHT_PAGE_H}pt; margin: 0 auto 16px; background: url(/wht/wht-form-blank.png) no-repeat 0 0 / 100% 100%; overflow: hidden; color: #000; font-family: Tahoma, 'Noto Sans Thai', sans-serif; }
        .wht-page .wht-t { position: absolute; line-height: 1; white-space: nowrap; }
        @media print {
          @page { size: A4; margin: 0; }
          body * { visibility: hidden; }
          .wht-print-area, .wht-print-area * { visibility: visible; }
          .wht-print-area { position: absolute; left: 0; top: 0; }
          .wht-page { margin: 0; page-break-after: always; }
          .wht-page:last-child { page-break-after: auto; }
          .no-print { display: none !important; }
          * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      `}</style>
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={16} /> กลับ</button>
        <button className="btn btn-success" onClick={() => window.print()}><Printer size={16} /> พิมพ์</button>
      </div>
      <div className="wht-print-area">
        {records.map((r) => (
          <WhtCertificatePage key={r.id} r={r} company={company} />
        ))}
      </div>
    </div>
  );
}

// Text placed so its baseline sits on PDF y (bottom-left origin).
function WhtText({ x, y, size = 9, bold = false, align = 'left', children }) {
  const transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : undefined;
  return (
    <span
      className="wht-t"
      style={{ left: `${x}pt`, bottom: `${y - size * 0.22}pt`, fontSize: `${size}pt`, fontWeight: bold ? 700 : 400, transform }}
    >
      {children}
    </span>
  );
}

function WhtCheck({ x, y, size = 7.5 }) {
  // Vector check mark centred on (x, y)
  const s = size;
  return (
    <svg
      style={{ position: 'absolute', left: `${x - s / 2}pt`, bottom: `${y - s * 0.5}pt`, width: `${s}pt`, height: `${s}pt`, overflow: 'visible' }}
      viewBox="0 0 10 10"
    >
      <polyline points="1.5,5.5 4,8 8.8,1.5" fill="none" stroke="#000" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhtCertificatePage({ r, company }) {
  const L = WHT_LAYOUT;
  const digits = (v) => String(v || '').replace(/\D/g, '').slice(0, 13);
  const tidBoxes = (xs, y, taxId) => digits(taxId).split('').map((d, i) => (
    i < xs.length ? <WhtText key={`${y}-${i}`} x={xs[i]} y={y} size={9} align="center">{d}</WhtText> : null
  ));
  const [pdy, pdm, pdd] = String(r.payDate || '').split('-');
  const payText = pdy && pdm && pdd ? `${pdd}/${pdm}/${pdy}` : '';
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const row = whtRowOf(r.incomeType);
  const rowY = L.income_rows[row];
  const incomeLabel = incomeTypeOf(r.incomeType)?.label.replace(/\s*\(ม\.40.*\)\s*$/, '') || '';
  const otherText = r.incomeDesc || incomeLabel;
  const [gInt, gSat] = splitMoney(r.amountPaid);
  const [tInt, tSat] = splitMoney(r.taxWithheld);
  const formMark = L.form_marks[r.formType];
  const condMark = L.condition_marks[String(r.condition)];
  const clip = (s, n) => String(s || '').slice(0, n);

  return (
    <div className="wht-page">
      {/* เลขที่ */}
      <WhtText x={L.certificate_no.x} y={L.certificate_no.y} size={9}>{r.certNo || ''}</WhtText>

      {/* ผู้มีหน้าที่หักภาษี ณ ที่จ่าย (ผู้จ่ายเงิน) */}
      <WhtText x={L.payer_name.x} y={L.payer_name.y} size={9}>{clip(company.name_th || company.name_en, 55)}</WhtText>
      <WhtText x={L.payer_address.x} y={L.payer_address.y} size={7.5}>{clip(company.address_th, 100)}</WhtText>
      {tidBoxes(L.payer_tax_id_xs, L.payer_tax_id_y, company.taxId)}

      {/* ผู้ถูกหักภาษี ณ ที่จ่าย (ผู้รับเงิน) */}
      <WhtText x={L.payee_name.x} y={L.payee_name.y} size={9}>{clip(r.payeeName, 55)}</WhtText>
      <WhtText x={L.payee_address.x} y={L.payee_address.y} size={7.5}>{clip(r.payeeAddress, 100)}</WhtText>
      {tidBoxes(L.payee_tax_id_xs, L.payee_tax_id_y, r.payeeTaxId)}

      {/* แบบ ภ.ง.ด. */}
      {formMark && <WhtCheck x={formMark.x} y={formMark.y} />}

      {/* ข้อ 6 รายละเอียดอื่นๆ */}
      {row === '6' && otherText && (
        <WhtText x={L.other_description.x} y={L.other_description.y} size={8}>{clip(otherText, 40)}</WhtText>
      )}

      {/* รายการเงินได้ */}
      <WhtText x={L.date_x} y={rowY} size={9}>{payText}</WhtText>
      <WhtText x={L.gross_int_x} y={rowY} size={9} align="right">{gInt}</WhtText>
      <WhtText x={L.gross_sat_x} y={rowY} size={9}>{gSat}</WhtText>
      <WhtText x={L.tax_int_x} y={rowY} size={9} align="right">{tInt}</WhtText>
      <WhtText x={L.tax_sat_x} y={rowY} size={9}>{tSat}</WhtText>

      {/* รวม */}
      <WhtText x={L.gross_int_x} y={L.totals_y} size={9} bold align="right">{gInt}</WhtText>
      <WhtText x={L.gross_sat_x} y={L.totals_y} size={9} bold>{gSat}</WhtText>
      <WhtText x={L.tax_int_x} y={L.totals_y} size={9} bold align="right">{tInt}</WhtText>
      <WhtText x={L.tax_sat_x} y={L.totals_y} size={9} bold>{tSat}</WhtText>

      <WhtText x={L.amount_words.x} y={L.amount_words.y} size={9}>{bahttext(Number(r.taxWithheld) || 0)}</WhtText>

      {/* เงื่อนไขการหักภาษี */}
      {condMark && <WhtCheck x={condMark.x} y={condMark.y} size={7} />}

      {/* วัน เดือน ปี ที่ออกหนังสือรับรอง (วันที่พิมพ์) */}
      <WhtText x={L.issue_date.day.x} y={L.issue_date.day.y} size={9} align="center">{pad(now.getDate())}</WhtText>
      <WhtText x={L.issue_date.month.x} y={L.issue_date.month.y} size={9} align="center">{pad(now.getMonth() + 1)}</WhtText>
      <WhtText x={L.issue_date.year.x} y={L.issue_date.year.y} size={9} align="center">{now.getFullYear()}</WhtText>
    </div>
  );
}

// "1,234" + "56" for the two-part amount boxes on the form
function splitMoney(v) {
  const n = Math.abs(Number(v) || 0);
  const [i, s] = n.toFixed(2).split('.');
  return [Number(i).toLocaleString('en-US'), s];
}
