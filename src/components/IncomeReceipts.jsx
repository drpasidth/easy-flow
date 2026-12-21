import React, { useState } from 'react';
import { ArrowLeft, Plus, Printer, Edit, Trash2, Save } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import { getDocThemeColor, themeStyle } from '../utils/docTheme';
import { DocHeader } from './PrintDocuments';
import { bankAccountOptions, buildIncomeReceiptLines } from '../utils/bankPosting';
import './PrintDocuments.css';

// Receipts (ใบรับเงิน): money the company receives, of one of these types.
export const RECEIPT_TYPES = {
  customer: 'รับเงินจากลูกค้า',
  retention_refund: 'รับเงินคืนค่าประกันผลงาน',
  other_refund: 'รับเงินคืนอื่น ๆ',
};
const METHODS = { cash: 'เงินสด', transfer: 'โอนเงิน', cheque: 'เช็ค' };
const CASH_ON_HAND = { code: '1110', bankName: '', accountNo: '' };

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v) => Number(v) || 0;
const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nextRVNo = (list) => {
  const max = Math.max(0, ...list.map((r) => parseInt(String(r.no || '').replace(/\D/g, ''), 10) || 0));
  return `RV-${String(max + 1).padStart(4, '0')}`;
};
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const newLine = (description = '', amount = '') => ({ key: Math.random().toString(36).slice(2), description, amount: String(amount) });

// Lines copied from an invoice (ใบแจ้งหนี้). They add up to the invoice total: item lines, then discount and VAT.
export function receiptLinesFromInvoice(inv) {
  const lines = (inv.items || []).map((it) => newLine(
    `${it.productCode ? `${it.productCode} - ` : ''}${it.productName || it.description || '-'}`,
    r2(it.amount ?? (Number(it.qty) || 0) * (Number(it.unitPrice) || 0)),
  ));
  const discount = Number(inv.discountAmount) || 0;
  if (discount > 0) lines.push(newLine('ส่วนลด', String(-r2(discount))));
  const vat = Number(inv.vat) || 0;
  if (inv.useVat !== false && vat > 0) lines.push(newLine('ภาษีมูลค่าเพิ่ม', String(r2(vat))));
  return lines;
}

export default function IncomeReceipts({
  receipts = [], contacts = [], invoices = [], accounts = [], company = {}, formatDateTH,
  onSave, onDelete, canCreate = true, canEdit = true, canDelete = true,
}) {
  const [editing, setEditing] = useState(null); // null = list, {} = new, record = edit
  const [printing, setPrinting] = useState(null); // record being printed

  if (editing) {
    return (
      <IncomeReceiptForm
        record={editing.id ? editing : null}
        nextNo={nextRVNo(receipts)}
        contacts={contacts}
        invoices={invoices}
        bankOptions={bankAccountOptions(accounts)}
        accounts={accounts}
        onCancel={() => setEditing(null)}
        onSave={(rec) => { onSave(rec); setEditing(null); }}
        company={company}
      />
    );
  }

  if (printing) {
    return <IncomeReceiptPrint record={printing} company={company} formatDateTH={formatDateTH} onBack={() => setPrinting(null)} />;
  }

  const dateText = (d) => (d && formatDateTH ? formatDateTH(d) : d || '—');

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">ใบรับเงิน (Receipt)</div>
        {canCreate && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> สร้างใบรับเงิน</button>}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>เลขที่</th>
              <th>วันที่</th>
              <th>ประเภท</th>
              <th>ผู้จ่ายเงิน</th>
              <th>วิธีรับ</th>
              <th className="text-end">จำนวนเงิน</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {receipts.length === 0 && (
              <tr><td colSpan={7} className="text-center text-muted">ยังไม่มีใบรับเงิน</td></tr>
            )}
            {receipts.map((r) => (
              <tr key={r.id}>
                <td>{r.no}</td>
                <td>{dateText(r.date)}</td>
                <td>{RECEIPT_TYPES[r.type] || '—'}</td>
                <td>{r.contactName}</td>
                <td>{METHODS[r.method] || '—'}</td>
                <td className="text-end">{money(r.amount)}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn btn-outline btn-sm" title="พิมพ์" onClick={() => setPrinting(r)}><Printer size={14} /></button>{' '}
                  {canEdit && <button className="btn btn-outline btn-sm" title="แก้ไข" onClick={() => setEditing(r)}><Edit size={14} /></button>}{' '}
                  {canDelete && (
                    <button
                      className="btn btn-outline btn-sm"
                      title="ลบ"
                      style={{ color: '#dc2626' }}
                      onClick={() => { if (window.confirm(`ลบใบรับเงิน ${r.no} ใช่หรือไม่?`)) onDelete(r.id); }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function IncomeReceiptForm({ record, nextNo, contacts, invoices = [], bankOptions, accounts, onSave, onCancel, company }) {
  const [form, setForm] = useState(() => {
    if (record) {
      // Older receipts have no lines: show the single amount as one line.
      const lines = record.items?.length ? record.items : [{ description: record.description || '', amount: record.amount }];
      return { ...record, invoiceId: record.invoiceId ?? '', items: lines.map((i) => newLine(i.description, i.amount ?? '')) };
    }
    return { id: null, no: nextNo, date: todayISO(), type: 'customer', contactId: '', method: 'transfer', reference: '', description: '', note: '', invoiceId: '', items: [newLine()], bankCode: '' };
  });
  const [error, setError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setLine = (key, patch) => setForm((f) => ({ ...f, items: f.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));
  const addLine = () => setForm((f) => ({ ...f, items: [...f.items, newLine()] }));
  const removeLine = (key) => setForm((f) => ({ ...f, items: f.items.length > 1 ? f.items.filter((i) => i.key !== key) : f.items }));
  const total = r2(form.items.reduce((s, i) => s + num(i.amount), 0));

  // Picking an invoice fills the customer and the lines from that invoice. The lines can still be edited.
  const pickInvoice = (invoiceId) => {
    const inv = invoices.find((x) => String(x.id) === String(invoiceId));
    if (!inv) return set({ invoiceId: '', invoiceNo: '' });
    const match = contacts.find((c) => String(c.id) === String(inv.customerId)) || contacts.find((c) => c.name === inv.customerName);
    setForm((f) => ({
      ...f,
      invoiceId: inv.id,
      invoiceNo: inv.no,
      contactId: match ? String(match.id) : f.contactId,
      description: f.description || `อ้างอิงใบแจ้งหนี้ ${inv.no}`,
      items: receiptLinesFromInvoice(inv),
    }));
  };

  const contact = contacts.find((c) => String(c.id) === String(form.contactId));

  const save = () => {
    if (!RECEIPT_TYPES[form.type]) return setError('กรุณาเลือกประเภทการรับเงิน');
    if (!contact) return setError('กรุณาเลือกผู้จ่ายเงิน');
    if (!form.date) return setError('กรุณาระบุวันที่');
    const lines = form.items.filter((i) => i.description.trim() || num(i.amount) !== 0).map(({ key, ...rest }) => ({ description: rest.description.trim(), amount: r2(rest.amount) }));
    if (lines.length === 0) return setError('กรุณาเพิ่มรายการรับเงินอย่างน้อย 1 รายการ');
    if (!(total > 0)) return setError('จำนวนเงินรวมต้องมากกว่า 0');
    // Cash posts to Cash on hand (1110); transfer and cheque post to the selected bank account.
    const needsBank = form.method === 'transfer' || form.method === 'cheque';
    const bank = form.method === 'cash' ? CASH_ON_HAND : needsBank ? bankOptions.find((b) => b.code === String(form.bankCode)) : null;
    if (needsBank && !bank) return setError('กรุณาเลือกบัญชีธนาคารที่รับเงิน');
    setError('');
    const rec = {
      ...form,
      id: form.id || String(Date.now()),
      contactId: contact.id,
      contactName: contact.name,
      contactTaxId: contact.taxId || '',
      contactAddress: contact.address || '',
      items: lines,
      amount: total,
      bankCode: bank ? bank.code : '',
      bankName: bank ? bank.bankName : '',
      bankAccountNo: bank ? bank.accountNo : '',
    };
    // A transfer is posted to Virtual Journals, so check the chart has every account it needs before saving.
    if (bank) {
      try { buildIncomeReceiptLines(rec, bank.code, accounts); } catch (e) { return setError(e.message); }
    }
    onSave(rec);
  };

  return (
    <div className="page doc-theme" style={themeStyle(getDocThemeColor(company, 'receipt'))}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">{record ? `แก้ไขใบรับเงิน ${record.no}` : 'สร้างใบรับเงิน'}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}><ArrowLeft size={16} /> กลับ</button>
          <button className="btn btn-success" onClick={save}><Save size={16} /> บันทึก</button>
        </div>
      </div>
      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card">
        <div className="row-2">
          <div className="col">
            <label>เลขที่ใบรับเงิน</label>
            <input value={form.no} readOnly />
          </div>
          <div className="col">
            <label>วันที่</label>
            <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ประเภทการรับเงิน</label>
            <select value={form.type} onChange={(e) => set({ type: e.target.value })}>
              {Object.entries(RECEIPT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="col">
            <label>ผู้จ่ายเงิน</label>
            <select value={form.contactId} onChange={(e) => set({ contactId: e.target.value })}>
              <option value="">— เลือกผู้จ่ายเงิน —</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>อ้างอิงใบแจ้งหนี้ (ดึงรายการจากใบแจ้งหนี้)</label>
            <select value={form.invoiceId || ''} onChange={(e) => pickInvoice(e.target.value)}>
              <option value="">— ไม่อ้างอิง —</option>
              {invoices.map((inv) => <option key={inv.id} value={inv.id}>{inv.no} — {inv.customerName || '-'}</option>)}
              {form.invoiceNo && !invoices.some((inv) => String(inv.id) === String(form.invoiceId)) && (
                <option value={form.invoiceId || ''}>{form.invoiceNo}</option>
              )}
            </select>
          </div>
          <div className="col">
            <label>วิธีรับเงิน</label>
            <select value={form.method} onChange={(e) => set({ method: e.target.value })}>
              {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        {(form.method === 'transfer' || form.method === 'cheque') && (
          <div className="row-2" style={{ marginTop: 12 }}>
            <div className="col">
              <label>บัญชีธนาคารที่รับเงิน (จากผังบัญชี)</label>
              <select value={form.bankCode || ''} onChange={(e) => set({ bankCode: e.target.value })}>
                <option value="">— เลือกบัญชีธนาคาร —</option>
                {bankOptions.map((b) => <option key={b.code} value={b.code}>{b.code} {b.label}</option>)}
              </select>
              {bankOptions.length === 0 && <div className="meta-line" style={{ color: '#b45309' }}>ไม่พบบัญชีธนาคารในผังบัญชี (เช่น 1102 เงินฝากธนาคาร)</div>}
            </div>
          </div>
        )}
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>เลขที่อ้างอิง (เลขเช็ค / เลขโอน)</label>
            <input value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
          </div>
          <div className="col">
            <label>รายละเอียด</label>
            <input value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </div>
        </div>
        <div className="col" style={{ marginTop: 12 }}>
          <label>หมายเหตุ</label>
          <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
        </div>

        <div className="table-section" style={{ marginTop: 16 }}>
          <table className="table">
            <thead>
              <tr>
                <th>รายการรับเงิน</th>
                <th className="text-end" style={{ width: '20%' }}>จำนวนเงิน</th>
                <th style={{ width: '4%' }} />
              </tr>
            </thead>
            <tbody>
              {form.items.map((it) => (
                <tr key={it.key}>
                  <td><input value={it.description} onChange={(e) => setLine(it.key, { description: e.target.value })} /></td>
                  <td><input type="number" step="0.01" className="text-end" value={it.amount} onChange={(e) => setLine(it.key, { amount: e.target.value })} /></td>
                  <td className="text-center">
                    <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeLine(it.key)} title="ลบแถว"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={addLine}><Plus size={14} /> เพิ่มรายการ</button>
          <div style={{ marginTop: 16, marginLeft: 'auto', maxWidth: 360 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em' }}><span>รวมรับเงิน</span><span>{money(total)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

function IncomeReceiptPrint({ record, company, formatDateTH, onBack }) {
  const accent = getDocThemeColor(company, 'receipt');
  const meta = [
    ['เลขที่', record.no],
    ['วันที่', record.date ? formatDateTH(record.date) : ''],
    ['ประเภท', RECEIPT_TYPES[record.type] || ''],
    ['วิธีรับเงิน', METHODS[record.method] || ''],
    ...(record.invoiceNo ? [['อ้างอิงใบแจ้งหนี้', record.invoiceNo]] : []),
    ...(record.bankCode && record.method !== 'cash' ? [['บัญชีรับโอน', [record.bankName, record.bankAccountNo].filter(Boolean).join(' ')]] : []),
    ['อ้างอิง', record.reference],
  ];
  return (
    <div>
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 16 }}>
        <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={16} /> กลับ</button>
        <button className="btn btn-success" onClick={() => window.print()}><Printer size={16} /> พิมพ์</button>
      </div>
      <div className="print-doc" style={{ '--doc-accent': accent }}>
        <div className="document-copy">
          <DocHeader
            company={company}
            customer={{ name: record.contactName, address: record.contactAddress, taxId: record.contactTaxId }}
            title="ใบรับเงิน"
            titleEn="Receipt"
            meta={meta}
            accent={accent}
          />
          <table className="doc-table">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>#</th>
                <th>รายการ</th>
                <th className="text-end" style={{ width: '20%' }}>จำนวนเงิน</th>
              </tr>
            </thead>
            <tbody>
              {(record.items?.length ? record.items : [{ description: `${RECEIPT_TYPES[record.type] || '-'}${record.description ? `\n${record.description}` : ''}`, amount: record.amount }]).map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td style={{ whiteSpace: 'pre-line' }}>{it.description || '-'}</td>
                  <td className="text-end">{money(it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="print-totals">
            <div className="total-row total-bold" style={{ borderTopColor: accent }}><span>รวมรับเงิน</span><span>{money(record.amount)}</span></div>
          </div>
          <div style={{ marginTop: 8 }}>({bahttext(Number(record.amount) || 0)})</div>
          <p style={{ marginTop: 16 }}>ข้าพเจ้าได้รับเงินจำนวนข้างต้นไว้เรียบร้อยแล้ว</p>
          <div className="print-footer" style={{ marginTop: 40 }}>
            <div className="signature-block">
              <div className="sig-party">{company.name_th || company.name_en || ''}</div>
              <div className="sig-line">ผู้รับเงิน</div>
              <div className="sig-line">วันที่</div>
            </div>
            <div className="signature-block">
              <div className="sig-party">{record.contactName}</div>
              <div className="sig-line">ผู้จ่ายเงิน</div>
              <div className="sig-line">วันที่</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
