import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import html2pdf from 'html2pdf.js';
import { VAT_RATE } from '../data/mockData';
import { getDocThemeColor, themeStyle } from '../utils/docTheme';
import NewContactModal from './NewContactModal';
import { PurchaseOrderPrint, PurchaseOrderDocument } from './PrintDocuments';

// Purchase Orders: list of orders to suppliers (vendors) and the form to create/edit them.
// Amounts are entered before VAT; VAT is added when the order uses VAT.
// Generate PDF and Send Email are on the Print page; the PDF is the same document that is printed.

export const PO_STATUS = {
  draft: 'Draft',
  approved: 'Approved',
  emailed: 'Emailed',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NO_OPTIONS = { signature: false, seal: false };

// Renders the Purchase Order document off-screen (with the chosen signature/seal options)
// and converts it to a PDF. Returns the PDF as a base64 string (without the data: prefix).
const renderPurchaseOrderPdf = async (order, company, vendor, formatDateTH, options) => {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:0;top:0;width:794px;background:#fff;z-index:-1;';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => {
      root.render(
        <PurchaseOrderDocument
          po={order}
          company={company || {}}
          vendor={vendor}
          formatDateTH={formatDateTH}
          options={options}
        />
      );
    });
    // Wait for the signature/seal images to load before capturing.
    await Promise.all([...host.querySelectorAll('img')].map((img) => img.decode().catch(() => null)));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const el = host.querySelector('.document-copy') || host;
    const uri = await html2pdf()
      .set({
        margin: 10,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      })
      .from(el)
      .outputPdf('datauristring');
    return uri.slice(uri.indexOf(',') + 1);
  } finally {
    root.unmount();
    host.remove();
  }
};

const downloadBase64Pdf = (base64, filename) => {
  const a = document.createElement('a');
  a.href = `data:application/pdf;base64,${base64}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

const defaultEmailMessage = (o, company) => [
  'Dear Sir/Madam,',
  '',
  `Please find attached Purchase Order ${o.no}.`,
  '',
  company?.emailSignature || '',
].join('\n');

// Older orders used 'sent' / 'received'; map them to the current statuses.
const statusOf = (s) => ({ sent: 'emailed', received: 'approved' }[s] || (PO_STATUS[s] ? s : 'draft'));

const num = (v) => Number(v) || 0;

const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const nextPONo = (orders) => {
  const max = Math.max(0, ...orders.map((o) => parseInt(String(o.no || '').replace(/\D/g, ''), 10) || 0));
  return `PO-${String(max + 1).padStart(4, '0')}`;
};

// PDF file name: PO-YYYY-MM-DD-xxx.pdf (order date + the order's running number).
const pdfFileName = (o) => {
  const seq = String(parseInt(String(o.no || '').replace(/\D/g, ''), 10) || 0).padStart(3, '0');
  return `PO-${o.date || todayISO()}-${seq}.pdf`;
};

const newItem = () => ({
  key: Math.random().toString(36).slice(2),
  productId: '', description: '', unit: '', qty: 1, unitCost: 0,
});

// vatType 'exclusive': unit costs are before VAT, VAT is added on top.
// vatType 'inclusive': unit costs already include VAT, VAT is extracted from the total.
export const calcPOTotals = (items, useVat, vatType = 'exclusive') => {
  const gross = items.reduce((s, i) => s + num(i.qty) * num(i.unitCost), 0);
  if (!useVat) return { subtotal: gross, vat: 0, total: gross };
  if (vatType === 'inclusive') {
    const subtotal = gross / (1 + VAT_RATE);
    return { subtotal, vat: gross - subtotal, total: gross };
  }
  const vat = gross * VAT_RATE;
  return { subtotal: gross, vat, total: gross + vat };
};

export default function PurchaseOrders({
  orders = [], vendors = [], products = [], formatCurrency, formatDateTH, onSaveContact, company,
  onSave, onDelete, canCreate = true, canEdit = true, canDelete = true,
}) {
  const [editing, setEditing] = useState(null); // null = list, {} = new, order = edit
  const [printing, setPrinting] = useState(null); // purchase order shown on the Print page
  const [printOptions, setPrintOptions] = useState(NO_OPTIONS); // { signature, seal } checkboxes
  const [mailing, setMailing] = useState(null); // email modal state
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error', text }
  const [busy, setBusy] = useState(false); // PDF generation in progress

  if (editing) {
    return (
      <PurchaseOrderForm
        order={editing.id ? editing : null}
        nextNo={nextPONo(orders)}
        vendors={vendors}
        onSaveContact={onSaveContact}
        products={products}
        formatCurrency={formatCurrency}
        onCancel={() => setEditing(null)}
        theme={getDocThemeColor(company, 'purchase_order')}
        onSave={(rec) => { onSave(rec); setEditing(null); }}
      />
    );
  }

  const fmt = (n) => formatCurrency(n);
  const dateText = (d) => (d ? formatDateTH(d) : '—');
  const vendorOf = (o) => vendors.find((v) => String(v.id) === String(o.vendorId));

  // Records the date of each status change: approvedAt when approved, emailedAt when emailed.
  const setStatus = (o, status) => {
    const s = statusOf(status);
    const stamp = {};
    if (s === 'approved') stamp.approvedAt = todayISO();
    if (s === 'emailed') stamp.emailedAt = todayISO();
    onSave({ ...o, status: s, ...stamp });
  };

  const openPrint = (o) => {
    setPrinting(o);
    setPrintOptions(NO_OPTIONS);
  };

  // Generate PDF: builds the PDF from the Print page layout and downloads it.
  const generatePdf = async (o, options) => {
    setBusy(true);
    try {
      const b64 = await renderPurchaseOrderPdf(o, company, vendorOf(o), formatDateTH, options);
      const fileName = pdfFileName(o);
      downloadBase64Pdf(b64, fileName);
      setNotice({ type: 'success', text: `✅ สร้างไฟล์ PDF ${fileName} สำเร็จ` });
    } catch (err) {
      setNotice({ type: 'error', text: `❌ สร้างไฟล์ PDF ${o.no} ไม่สำเร็จ: ${err.message}` });
    } finally {
      setBusy(false);
    }
  };

  // Send Email: opens the modal; the PDF is generated with the current signature/seal options when sent.
  const openEmail = (o, options) => {
    const vendor = vendorOf(o);
    const subjectTpl = company?.poEmailSubject || 'Purchase Order {no}';
    setMailing({
      order: o,
      options,
      to: vendor?.email || '',
      from: company?.senderEmail || '',
      subject: subjectTpl.replace('{no}', o.no || ''),
      message: defaultEmailMessage(o, company),
      error: '',
    });
  };

  const closeEmail = () => setMailing(null);

  // Sends the PO through the server (SMTP settings from Company Settings) with the PDF attached.
  const sendMailForm = async () => {
    const m = mailing;
    if (!EMAIL_RE.test(m.to.trim())) return setMailing({ ...m, error: 'กรุณากรอกอีเมลผู้รับ (To) ให้ถูกต้อง' });
    if (m.from && !EMAIL_RE.test(m.from.trim())) return setMailing({ ...m, error: 'From ไม่ใช่อีเมลที่ถูกต้อง' });
    setMailing({ ...m, error: '', sending: true });
    try {
      const pdfBase64 = await renderPurchaseOrderPdf(m.order, company, vendorOf(m.order), formatDateTH, m.options || NO_OPTIONS);
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: m.to.trim(),
          from: m.from.trim(),
          subject: m.subject,
          message: m.message,
          pdfBase64,
          filename: pdfFileName(m.order),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || `Send failed (${res.status})`);
      onSave({ ...m.order, status: 'emailed', emailedAt: todayISO(), pdfUrl: data.pdfUrl || m.order.pdfUrl || '' });
      const accepted = (data.accepted || [m.to.trim()]).join(', ');
      const files = data.attachments?.length ? data.attachments.join(', ') : 'ไม่มีไฟล์แนบ (server ยังเป็นเวอร์ชันเก่า กรุณา restart server)';
      setNotice({ type: 'success', text: `✅ ส่งอีเมล ${m.order.no} สำเร็จ ถึง: ${accepted} | แนบไฟล์: ${files}` });
      setMailing(null);
    } catch (err) {
      setMailing((cur) => cur && { ...cur, sending: false, error: `ส่งอีเมลไม่สำเร็จ: ${err.message}` });
      setNotice({ type: 'error', text: `❌ ส่งอีเมล ${m.order.no} ไม่สำเร็จ: ${err.message}` });
    }
  };

  const noticeBar = notice && (
    <div
      role="status"
      style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
        padding: '10px 14px', marginBottom: 12, borderRadius: 6,
        border: `1px solid ${notice.type === 'success' ? '#16a34a' : '#dc2626'}`,
        background: notice.type === 'success' ? '#f0fdf4' : '#fef2f2',
        color: notice.type === 'success' ? '#166534' : '#991b1b',
      }}
    >
      <span>{notice.text}</span>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setNotice(null)}>×</button>
    </div>
  );

  if (printing) {
    return (
      <div>
        <div className="no-print">{noticeBar}</div>
        <PurchaseOrderPrint
          po={printing}
          company={company || {}}
          vendor={vendorOf(printing)}
          formatDateTH={formatDateTH}
          options={printOptions}
          onOptionsChange={setPrintOptions}
          onBack={() => setPrinting(null)}
          onPrint={() => window.print()}
          onGeneratePdf={() => generatePdf(printing, printOptions)}
          onSendEmail={() => openEmail(printing, printOptions)}
          busy={busy}
        />
        {mailing && (
          <EmailModal mailing={mailing} setMailing={setMailing} onClose={closeEmail} onSend={sendMailForm} />
        )}
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">Purchase Orders (ใบสั่งซื้อ)</div>
        {canCreate && (
          <button className="btn btn-primary" onClick={() => setEditing({})}>+ New Purchase Order</button>
        )}
      </div>
      {noticeBar}
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>PO No.</th>
              <th>Date</th>
              <th>Supplier</th>
              <th>Expected</th>
              <th className="text-end">Total</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-muted">No purchase orders yet</td></tr>
            ) : orders.map((o) => (
              <tr key={o.id}>
                <td>{o.no}</td>
                <td>{dateText(o.date)}</td>
                <td>{o.vendorName}</td>
                <td>{dateText(o.expectedDate)}</td>
                <td className="text-end">{fmt(o.total)}</td>
                <td>
                  <div>{PO_STATUS[statusOf(o.status)]}</div>
                  {o.approvedAt && (
                    <div className="text-muted" style={{ fontSize: 12 }}>Approved: {dateText(o.approvedAt)}</div>
                  )}
                  {o.emailedAt && (
                    <div className="text-muted" style={{ fontSize: 12 }}>Emailed: {dateText(o.emailedAt)}</div>
                  )}
                  {o.pdfUrl && (
                    <div style={{ fontSize: 12, marginTop: 2 }}>
                      <a href={o.pdfUrl} target="_blank" rel="noreferrer">📄 {pdfFileName(o)}</a>
                    </div>
                  )}
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {canEdit && statusOf(o.status) === 'draft' && (
                    <button className="btn btn-outline btn-sm" onClick={() => setStatus(o, 'approved')}>Approve</button>
                  )}{' '}
                  <button className="btn btn-outline btn-sm" onClick={() => openPrint(o)} title="Print">Print</button>{' '}
                  {canEdit && <button className="btn btn-outline btn-sm" onClick={() => setEditing(o)}>Edit</button>}{' '}
                  {canDelete && (
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => { if (window.confirm(`ลบใบสั่งซื้อ ${o.no} ใช่หรือไม่?`)) onDelete(o.id); }}
                    >
                      Delete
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

// Send Email modal: To / From / Subject / Message and the PDF attachment.
function EmailModal({ mailing, setMailing, onClose, onSend }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send Purchase Order by email"
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
      onClick={onClose}
    >
      <div className="card" style={{ width: 520, maxWidth: '95vw', padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <div className="card-title" style={{ marginBottom: 12 }}>Send Purchase Order {mailing.order.no}</div>
        {mailing.error && <div style={{ color: '#dc2626', marginBottom: 8 }}>{mailing.error}</div>}
        <div className="col" style={{ marginBottom: 10 }}>
          <label>Send to *</label>
          <input type="email" value={mailing.to} onChange={(e) => setMailing({ ...mailing, to: e.target.value, error: '' })} />
        </div>
        <div className="col" style={{ marginBottom: 10 }}>
          <label>From</label>
          <input type="email" value={mailing.from} onChange={(e) => setMailing({ ...mailing, from: e.target.value, error: '' })} />
        </div>
        <div className="col" style={{ marginBottom: 10 }}>
          <label>Subject</label>
          <input type="text" value={mailing.subject} onChange={(e) => setMailing({ ...mailing, subject: e.target.value })} />
        </div>
        <div className="col" style={{ marginBottom: 10 }}>
          <label>Message</label>
          <textarea rows={7} value={mailing.message} onChange={(e) => setMailing({ ...mailing, message: e.target.value })} />
        </div>
        <div className="col" style={{ marginBottom: 14 }}>
          <label>Attachment</label>
          <div>📎 {pdfFileName(mailing.order)} (Purchase Order)</div>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={mailing.sending}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={onSend} disabled={mailing.sending}>
            {mailing.sending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PurchaseOrderForm({ order, nextNo, vendors, products, formatCurrency, onSave, onCancel, onSaveContact, theme }) {
  const [form, setForm] = useState(() => order
    ? { ...order, items: order.items.map((i) => ({ ...i, key: i.key || Math.random().toString(36).slice(2) })) }
    : { id: null, no: nextNo, date: todayISO(), vendorId: '', vendorName: '', expectedDate: '', reference: '', useVat: true, vatType: 'exclusive', status: 'draft', note: '', items: [newItem()] });
  const [error, setError] = useState('');
  const [showContact, setShowContact] = useState(false);

  const handleNewContact = (rec) => {
    const saved = onSaveContact ? onSaveContact(rec) : null;
    setShowContact(false);
    if (saved) setForm((f) => ({ ...f, vendorId: saved.id, vendorName: saved.name }));
  };

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (key, patch) => setForm((f) => ({
    ...f, items: f.items.map((i) => (i.key === key ? { ...i, ...patch } : i)),
  }));
  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, newItem()] }));
  const removeItem = (key) => setForm((f) => ({
    ...f, items: f.items.length > 1 ? f.items.filter((i) => i.key !== key) : f.items,
  }));

  const pickProduct = (key, productId) => {
    const p = products.find((x) => String(x.id) === String(productId));
    if (!p) return setItem(key, { productId: '', description: '', unit: '', unitCost: 0 });
    setItem(key, {
      productId: p.id,
      description: p.name || '',
      unit: p.unit || '',
      unitCost: num(p.cost) || num(p.price),
    });
  };

  const totals = calcPOTotals(form.items, form.useVat, form.vatType);

  const save = () => {
    const vendor = vendors.find((v) => String(v.id) === String(form.vendorId));
    if (!vendor) return setError('กรุณาเลือก Supplier (Vendor)');
    if (!form.date) return setError('กรุณาระบุวันที่');
    const items = form.items.filter((i) => i.productId || i.description.trim());
    if (items.length === 0) return setError('กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ');
    if (items.some((i) => !(num(i.qty) > 0))) return setError('จำนวนต้องมากกว่า 0');
    setError('');
    onSave({
      ...form,
      id: form.id || String(Date.now()),
      vendorName: vendor.name,
      items: items.map(({ key, ...rest }) => ({ ...rest, qty: num(rest.qty), unitCost: num(rest.unitCost), amount: num(rest.qty) * num(rest.unitCost) })),
      vatType: form.vatType || 'exclusive',
      subtotal: totals.subtotal,
      vat: totals.vat,
      total: totals.total,
    });
  };

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">{order ? `Edit Purchase Order ${order.no}` : 'Purchase Order Form'}</div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row-2">
          <div className="col">
            <label>PO No.</label>
            <input type="text" value={form.no} readOnly />
          </div>
          <div className="col">
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div className="col">
            <label>Supplier (Vendor)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <select style={{ flex: 1 }} value={form.vendorId} onChange={(e) => set({ vendorId: e.target.value })}>
                <option value="">— เลือก Supplier —</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              {onSaveContact && (
                <button type="button" className="btn btn-outline" onClick={() => setShowContact(true)}>+ Contact</button>
              )}
            </div>
            {vendors.length === 0 && <div className="meta-line">ยังไม่มี Vendor — กด + Contact เพื่อเพิ่ม</div>}
            {showContact && <NewContactModal defaultType="vendor" onSave={handleNewContact} onClose={() => setShowContact(false)} />}
          </div>
          <div className="col">
            <label>Expected delivery date</label>
            <input type="date" value={form.expectedDate} onChange={(e) => set({ expectedDate: e.target.value })} />
          </div>
          <div className="col">
            <label>Reference / Supplier quote no.</label>
            <input type="text" value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
          </div>
          <div className="col">
            <label>Status</label>
            <select value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {Object.entries(PO_STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Items</span></div>
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th style={{ minWidth: 180 }}>Product</th>
                <th>Description</th>
                <th style={{ width: 80 }}>Unit</th>
                <th className="text-end" style={{ width: 100 }}>Qty</th>
                <th className="text-end" style={{ width: 130 }}>Unit cost</th>
                <th className="text-end" style={{ width: 130 }}>Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {form.items.map((i) => (
                <tr key={i.key}>
                  <td>
                    <select value={i.productId} onChange={(e) => pickProduct(i.key, e.target.value)}>
                      <option value="">— เลือกสินค้า —</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} - ` : ''}{p.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <input type="text" value={i.description} onChange={(e) => setItem(i.key, { description: e.target.value })} />
                  </td>
                  <td>
                    <input type="text" value={i.unit} onChange={(e) => setItem(i.key, { unit: e.target.value })} />
                  </td>
                  <td>
                    <input type="number" min="0" step="any" className="text-end" value={i.qty} onChange={(e) => setItem(i.key, { qty: e.target.value })} />
                  </td>
                  <td>
                    <input type="number" min="0" step="any" className="text-end" value={i.unitCost} onChange={(e) => setItem(i.key, { unitCost: e.target.value })} />
                  </td>
                  <td className="text-end">{formatCurrency(num(i.qty) * num(i.unitCost))}</td>
                  <td>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => removeItem(i.key)} disabled={form.items.length <= 1}>×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={addItem}>+ Add item</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row-2">
          <div className="col">
            <label>Note</label>
            <textarea rows={4} value={form.note} onChange={(e) => set({ note: e.target.value })} />
            <label style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
              <input type="checkbox" checked={form.useVat} onChange={(e) => set({ useVat: e.target.checked })} />
              Include VAT {(VAT_RATE * 100).toFixed(0)}%
            </label>
            <label style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
              <input
                type="checkbox"
                disabled={!form.useVat}
                checked={form.useVat && form.vatType === 'inclusive'}
                onChange={(e) => set({ vatType: e.target.checked ? 'inclusive' : 'exclusive' })}
              />
              VAT Inclusive (unit cost already includes VAT) — unchecked = VAT Exclusive
            </label>
          </div>
          <div className="col">
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>VAT</span><span>{formatCurrency(totals.vat)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontWeight: 600, fontSize: '1.1em' }}><span>Total</span><span>{formatCurrency(totals.total)}</span></div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={save}>Save Purchase Order</button>
      </div>
    </div>
  );
}
