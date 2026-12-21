import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Plus, Printer, Edit, Trash2, Save } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import { getDocThemeColor, themeStyle } from '../utils/docTheme';
import { DocHeader } from './PrintDocuments';
import { bankAccountOptions, buildIncomeReceiptLines, buildChequeReceivedLines } from '../utils/bankPosting';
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
  receipts = [], chequeRows, contacts = [], invoices = [], accounts = [], company = {}, formatDateTH,
  onSave, onDelete, onPostCheque, canCreate = true, canEdit = true, canDelete = true,
}) {
  const [editing, setEditing] = useState(null); // null = list, {} = new, record = edit
  const [printing, setPrinting] = useState(null); // record being printed
  const [tab, setTab] = useState('receipts'); // 'receipts' | 'cheques' (ทะเบียนเช็ครับ)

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

  const tabs = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button className={`btn btn-sm ${tab === 'receipts' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('receipts')}>ใบรับเงิน</button>
      <button className={`btn btn-sm ${tab === 'cheques' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('cheques')}>ทะเบียนเช็ครับ</button>
    </div>
  );

  if (tab === 'cheques') {
    return <ChequeRegister receipts={chequeRows || receipts} tabs={tabs} dateText={dateText} onPostCheque={onPostCheque} accounts={accounts} />;
  }

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">ใบรับเงิน (Receipt)</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {tabs}
          {canCreate && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> สร้างใบรับเงิน</button>}
        </div>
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

// ทะเบียนเช็ครับ: cheque receipts. A cheque is posted to JV only when it clears (เช็คผ่านเข้าบัญชี).
export function ChequeRegister({ receipts = [], tabs, dateText, onPostCheque, accounts = [] }) {
  const cheques = receipts.filter((r) => r.method === 'cheque');
  // A cheque is cleared once its clearing JV exists (jvNo: older records that were posted when they cleared).
  const isCleared = (r) => !!(r.clearJvNo || r.jvNo);
  const pendingCount = cheques.filter((r) => !isCleared(r)).length;
  // Clearing date chosen per cheque (defaults to today). Used as the JV date when posting.
  const [clearDates, setClearDates] = useState({});
  const clearDateOf = (r) => clearDates[r.id] || todayISO();
  // Popup for choosing the bank account the cheque was deposited into.
  const [clearing, setClearing] = useState(null); // { row, date, bankCode }
  const bankOptions = bankAccountOptions(accounts);
  const confirmClear = () => {
    if (!clearing.bankCode) return;
    onPostCheque && onPostCheque(clearing.row, clearing.date, clearing.bankCode);
    setClearing(null);
  };
  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">ทะเบียนเช็ครับ ({pendingCount} ฉบับรอเช็คผ่าน)</div>
        {tabs}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>วันที่รับเช็ค</th>
              <th>ชื่อผู้สั่งจ่าย</th>
              <th>เลขที่เช็ค</th>
              <th>ธนาคาร</th>
              <th>วันที่สั่งจ่าย</th>
              <th className="text-end">จำนวนเงิน</th>
              <th>วันที่เช็คผ่าน</th>
              <th>สถานะ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cheques.length === 0 && (
              <tr><td colSpan={9} className="text-center text-muted">ยังไม่มีเช็ครับ</td></tr>
            )}
            {cheques.map((r) => (
              <tr key={r.id}>
                <td>{dateText(r.date)}</td>
                <td>{r.contactName}</td>
                <td>{r.chequeNo || '—'}</td>
                <td>{r.chequeBank || '—'}</td>
                <td>{dateText(r.chequeDate)}</td>
                <td className="text-end">{money(r.amount)}</td>
                <td>
                  {isCleared(r) ? dateText(r.chequeClearedDate) : (
                    <input type="date" value={clearDateOf(r)} onChange={(e) => setClearDates({ ...clearDates, [r.id]: e.target.value })} />
                  )}
                </td>
                <td>{isCleared(r) ? `เช็คผ่านแล้ว (${r.clearJvNo || r.jvNo})` : 'รอเช็คผ่าน (ตั๋วเงินรับ)'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {!isCleared(r) && (
                    <button
                      className="btn btn-success btn-sm"
                      disabled={!clearDateOf(r)}
                      onClick={() => setClearing({ row: r, date: clearDateOf(r), bankCode: '' })}
                    >เช็คผ่านเข้าบัญชี</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {clearing && createPortal(
        <div style={clearOverlay}>
          <div className="card" style={{ width: 460, maxWidth: '100%', padding: 20 }}>
            <h3 style={{ marginTop: 0 }}>เช็คผ่านเข้าบัญชี</h3>
            <div style={{ marginBottom: 12, color: '#475569' }}>
              เช็คเลขที่ {clearing.row.chequeNo || '—'} · {clearing.row.contactName || '—'} · {money(clearing.row.amount)} บาท
            </div>
            <div style={{ marginBottom: 12 }}>
              <label>บัญชีธนาคารที่เงินเข้า (จากผังบัญชี)</label>
              <select value={clearing.bankCode} onChange={(e) => setClearing({ ...clearing, bankCode: e.target.value })}>
                <option value="">-- เลือกบัญชีธนาคาร --</option>
                {bankOptions.map((b) => <option key={b.code} value={b.code}>{b.code} {b.label}</option>)}
              </select>
              {bankOptions.length === 0 && (
                <div className="text-muted" style={{ marginTop: 6 }}>ไม่พบบัญชีธนาคารในผังบัญชี (รหัส 11xx ชื่อมีคำว่า "ธนาคาร" หรือ "เงินฝาก")</div>
              )}
            </div>
            <div style={{ marginBottom: 16 }}>
              <label>วันที่เช็คผ่าน</label>
              <input type="date" value={clearing.date} onChange={(e) => setClearing({ ...clearing, date: e.target.value })} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setClearing(null)}>ยกเลิก</button>
              <button className="btn btn-success" disabled={!clearing.bankCode || !clearing.date} onClick={confirmClear}>
                ลงบัญชี (Dr ธนาคาร / Cr ลูกหนี้)
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

const clearOverlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
};

function IncomeReceiptForm({ record, nextNo, contacts, invoices = [], bankOptions, accounts, onSave, onCancel, company }) {
  const [form, setForm] = useState(() => {
    if (record) {
      // Older receipts have no lines: show the single amount as one line.
      const lines = record.items?.length ? record.items : [{ description: record.description || '', amount: record.amount }];
      return { ...record, invoiceId: record.invoiceId ?? '', items: lines.map((i) => newLine(i.description, i.amount ?? '')) };
    }
    return { id: null, no: nextNo, date: todayISO(), type: 'customer', contactId: '', method: 'transfer', reference: '', description: '', note: '', invoiceId: '', items: [newLine()], bankCode: '', chequeNo: '', chequeBank: '', chequeDate: '' };
  });
  const [error, setError] = useState('');
  // Cheque details are entered in a popup when the payment method is เช็ค.
  const [chequeModal, setChequeModal] = useState(false);
  const [prevMethod, setPrevMethod] = useState('transfer');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const changeMethod = (m) => {
    if (m === 'cheque' && form.method !== 'cheque') {
      setPrevMethod(form.method);
      setChequeModal(true);
    }
    set({ method: m });
  };
  // Closing the popup without cheque details goes back to the previous method.
  const cancelCheque = () => {
    setChequeModal(false);
    if (!form.chequeNo) set({ method: prevMethod });
  };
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
    if (form.method === 'cheque' && (!String(form.chequeNo || '').trim() || !String(form.chequeBank || '').trim() || !form.chequeDate)) {
      return setError('กรุณากรอกเลขที่เช็ค ชื่อธนาคาร และวันที่สั่งจ่ายของเช็ค');
    }
    if (!form.date) return setError('กรุณาระบุวันที่');
    const lines = form.items.filter((i) => i.description.trim() || num(i.amount) !== 0).map(({ key, ...rest }) => ({ description: rest.description.trim(), amount: r2(rest.amount) }));
    if (lines.length === 0) return setError('กรุณาเพิ่มรายการรับเงินอย่างน้อย 1 รายการ');
    if (!(total > 0)) return setError('จำนวนเงินรวมต้องมากกว่า 0');
    // Cash posts to Cash on hand (1110); transfer and cheque post to the selected bank account.
    const needsBank = form.method === 'transfer' || form.method === 'cheque';
    const bank = form.method === 'cash' ? CASH_ON_HAND : needsBank ? bankOptions.find((b) => b.code === String(form.bankCode)) : null;
    if (needsBank && !bank) return setError('กรุณาเลือกบัญชีธนาคารที่รับเงิน');
    if (form.method === 'cheque') {
      try { buildChequeReceivedLines({ ...form, amount: total }, accounts); } catch (e) { return setError(e.message); }
    }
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
      {chequeModal && (
        <ChequeModal
          initial={form}
          total={total}
          onConfirm={(data) => { set(data); setChequeModal(false); }}
          onCancel={cancelCheque}
        />
      )}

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
            <select value={form.method} onChange={(e) => changeMethod(e.target.value)}>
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
        {form.method === 'cheque' && (
          <div className="row-2" style={{ marginTop: 12 }}>
            <div className="col">
              <label>ข้อมูลเช็ค</label>
              <div>
                {form.chequeNo
                  ? `เลขที่ ${form.chequeNo} · ${form.chequeBank} · วันที่สั่งจ่าย ${form.chequeDate}`
                  : <span className="text-muted">ยังไม่ได้กรอกข้อมูลเช็ค</span>}{' '}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setChequeModal(true)}>กรอก/แก้ไขข้อมูลเช็ค</button>
              </div>
            </div>
            <div className="col" />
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

const modalOverlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
};

// Popup for cheque details (ข้อมูลเช็ค). Confirms into the receipt form; cancel leaves the form unchanged.
function ChequeModal({ initial, total, onConfirm, onCancel }) {
  const [draft, setDraft] = useState({
    chequeNo: initial.chequeNo || '',
    chequeBank: initial.chequeBank || '',
    chequeDate: initial.chequeDate || '',
  });
  const [err, setErr] = useState('');
  const confirm = () => {
    if (!draft.chequeNo.trim() || !draft.chequeBank.trim() || !draft.chequeDate) {
      return setErr('กรุณากรอกเลขที่เช็ค ชื่อธนาคาร และวันที่สั่งจ่ายของเช็ค');
    }
    onConfirm({ chequeNo: draft.chequeNo.trim(), chequeBank: draft.chequeBank.trim(), chequeDate: draft.chequeDate });
  };
  return (
    <div style={modalOverlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="card" style={{ width: 'min(520px, 100%)', display: 'grid', gap: 12 }}>
        <div className="card-header">
          <span className="card-title">ข้อมูลเช็ครับ</span>
          <span className="text-muted" style={{ fontSize: 13 }}>จำนวนเงิน {money(total)} บาท</span>
        </div>
        <div>
          <label>เลขที่เช็ค</label>
          <input autoFocus value={draft.chequeNo} onChange={(e) => setDraft({ ...draft, chequeNo: e.target.value })} />
        </div>
        <div>
          <label>ชื่อธนาคาร (ธนาคารของเช็ค)</label>
          <input value={draft.chequeBank} onChange={(e) => setDraft({ ...draft, chequeBank: e.target.value })} />
        </div>
        <div>
          <label>วันที่สั่งจ่าย</label>
          <input type="date" value={draft.chequeDate} onChange={(e) => setDraft({ ...draft, chequeDate: e.target.value })} />
        </div>
        {err && <div style={{ color: '#dc2626', fontSize: 13 }}>{err}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={onCancel}>ยกเลิก</button>
          <button type="button" className="btn btn-primary" onClick={confirm}>ยืนยันข้อมูลเช็ค</button>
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
    ...(record.method === 'cheque' ? [
      ['เลขที่เช็ค', record.chequeNo],
      ['ธนาคารของเช็ค', record.chequeBank],
      ['วันที่สั่งจ่าย', record.chequeDate ? formatDateTH(record.chequeDate) : ''],
    ] : []),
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
