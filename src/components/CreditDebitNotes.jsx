import React, { useState } from 'react';
import { Plus, Edit, Trash2, Save, ArrowLeft, Printer } from 'lucide-react';
import { useAuth } from './AuthGate';
import ActionMenu from './ActionMenu';
import DocCopies from './DocCopies';
import { DocHeader, Totals, SignatureFooter, PrintToolbar } from './PrintDocuments';
import { getDocThemeColor, themeStyle } from '../utils/docTheme';
import { bahttext } from '../utils/bahttext';
import { VAT_RATE } from '../data/mockData';
import { docNumberMode } from '../utils/docNumbers';

// Credit note (ใบลดหนี้): reduces what the customer owes.
// Debit note (ใบเพิ่มหนี้): increases what the customer owes.
export const CDN_TYPES = {
  credit: { label: 'Credit Note', th: 'ใบลดหนี้', prefix: 'CN' },
  debit: { label: 'Debit Note', th: 'ใบเพิ่มหนี้', prefix: 'DB' },
};

const MODULE = 'credit_debit_notes';
const THEME_KEY = 'credit_debit_note';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const blankItem = () => ({ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 });

// Totals for a note. Same VAT rules as the sales documents.
export function calcCDNTotals(items, useVat, vatType) {
  const subtotal = items.reduce((s, it) => s + Number(it.amount || 0), 0);
  let vat = 0;
  let total = subtotal;
  if (useVat) {
    if (vatType === 'inclusive') {
      vat = (subtotal * VAT_RATE) / (1 + VAT_RATE);
    } else {
      vat = subtotal * VAT_RATE;
      total = subtotal + vat;
    }
  }
  return { subtotal, vat, total };
}

// ========== LIST ==========
export function CreditDebitNotesList({ notes, formatDateTH, onAdd, onEdit, onPrint }) {
  const { can } = useAuth();
  const canCreate = can(MODULE, 'create');
  const canEdit = can(MODULE, 'edit');
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Credit/Debit Notes</div>
        {canCreate && (
          <div className="page-actions">
            <button
              className="btn"
              onClick={() => onAdd('credit')}
              style={{ background: '#16a34a', borderColor: '#16a34a', color: '#fff' }}
            >
              <Plus size={18} /> Create Credit Note
            </button>
            <button
              className="btn"
              onClick={() => onAdd('debit')}
              style={{ background: '#ea580c', borderColor: '#ea580c', color: '#fff' }}
            >
              <Plus size={18} /> Create Debit Note
            </button>
          </div>
        )}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Type</th>
              <th>Customer</th>
              <th>Invoice</th>
              <th>Reason</th>
              <th className="text-end">Total</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {notes.length === 0 ? (
              <tr><td colSpan={8} className="text-center text-muted">No credit/debit notes</td></tr>
            ) : (
              notes.map((cn) => (
                <tr key={cn.id}>
                  <td>{cn.no}</td>
                  <td>{formatDateTH(cn.date)}</td>
                  <td><span className={`badge ${cn.type === 'credit' ? 'badge-confirmed' : 'badge-partial'}`}>{CDN_TYPES[cn.type]?.label || cn.type}</span></td>
                  <td>{cn.customerName}</td>
                  <td>{cn.invoiceNo || '—'}</td>
                  <td>{cn.reason || '—'}</td>
                  <td className="text-end">{money(cn.total)}</td>
                  <td className="text-center">
                    <ActionMenu items={[
                      {
                        label: 'Print',
                        icon: <Printer size={16} />,
                        onClick: () => onPrint(cn),
                      },
                      canEdit && {
                        label: 'Edit',
                        icon: <Edit size={16} />,
                        onClick: () => onEdit(cn),
                      },
                    ]} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ========== FORM ==========
export function CreditDebitNoteForm({ type, doc, customers, invoices = [], products = [], company, formatDate, onSave, onCancel }) {
  const { can } = useAuth();
  const canWrite = doc ? can(MODULE, 'edit') : can(MODULE, 'create');
  const [draft, setDraft] = useState(() => (doc
    ? { ...doc, items: (doc.items || []).map((it) => ({ ...it })) }
    : {
      type, date: formatDate(new Date()), customerId: '', invoiceNo: '', reason: '', note: '',
      useVat: true, vatType: 'exclusive', items: [blankItem()],
    }));

  const info = CDN_TYPES[draft.type] || CDN_TYPES.credit;
  const theme = getDocThemeColor(company, THEME_KEY);
  // Manual numbering (new notes only): draft.manualNo is checked by App when saving.
  const numberMode = docNumberMode(company, draft.type === 'debit' ? 'debitNote' : 'creditNote');
  const totals = calcCDNTotals(draft.items, draft.useVat, draft.vatType);

  const set = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  // Picking an invoice fills in its customer when none is chosen yet.
  const pickInvoice = (invoiceNo) => {
    const inv = invoices.find((x) => x.no === invoiceNo);
    setDraft((d) => ({
      ...d,
      invoiceNo,
      customerId: d.customerId || (inv?.customerId ? String(inv.customerId) : d.customerId),
    }));
  };

  const setItem = (index, field, value) => setDraft((d) => ({
    ...d,
    items: d.items.map((it, i) => {
      if (i !== index) return it;
      const next = { ...it, [field]: value };
      if (field === 'productId') {
        const p = products.find((x) => String(x.id) === String(value));
        if (p) {
          next.productName = p.name;
          next.productCode = p.code;
          next.unit = p.unit || '';
          next.unitPrice = p.price || 0;
        }
      }
      if (field === 'productId' || field === 'qty' || field === 'unitPrice') {
        next.amount = Number(next.qty || 0) * Number(next.unitPrice || 0);
      }
      return next;
    }),
  }));

  const addItem = () => set('items', [...draft.items, blankItem()]);
  const removeItem = (index) => {
    if (draft.items.length === 1) return;
    set('items', draft.items.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const customer = customers.find((c) => String(c.id) === String(draft.customerId));
    if (!customer) return window.alert('กรุณาเลือกลูกค้า (Please select a customer)');
    const items = draft.items
      .filter((it) => it.productName || Number(it.qty))
      .map((it) => ({
        ...it,
        qty: Number(it.qty) || 0,
        unitPrice: Number(it.unitPrice) || 0,
        amount: Number(it.amount) || 0,
      }));
    if (items.length === 0) return window.alert('กรุณาเพิ่มรายการ (Please add at least one item)');
    const { subtotal, vat, total } = calcCDNTotals(items, draft.useVat, draft.vatType);
    onSave({
      ...draft,
      customerId: String(customer.id),
      customerName: customer.name,
      items,
      subtotal, vat, total,
    });
  };

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">{doc ? 'Edit' : 'Create'} {info.label}</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          {canWrite && (
            <button className="btn btn-success" onClick={handleSave}>
              <Save size={18} /> Save {info.label}
            </button>
          )}
        </div>
      </div>
      <div className="card">
        {!doc && numberMode === 'manual' && (
          <div className="row-2" style={{ marginBottom: '1rem' }}>
            <div className="col">
              <label>{info.label} Number</label>
              <input type="text" value={draft.manualNo || ''} placeholder={draft.type === 'debit' ? 'เช่น DB-0001' : 'เช่น CN-0001'} onChange={(e) => set('manualNo', e.target.value)} />
            </div>
          </div>
        )}
        <div className="row-2">
          <div className="col">
            <label>Customer</label>
            <select value={draft.customerId || ''} onChange={(e) => set('customerId', e.target.value)}>
              <option value="">-- Select Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Date</label>
            <input type="date" value={draft.date || ''} onChange={(e) => set('date', e.target.value)} />
          </div>
          <div className="col">
            <label>Invoice No. (อ้างอิง)</label>
            <select value={draft.invoiceNo || ''} onChange={(e) => pickInvoice(e.target.value)}>
              <option value="">-- None --</option>
              {invoices.map((inv) => (
                <option key={inv.id} value={inv.no}>{inv.no} - {inv.customerName}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Reason (เหตุผล)</label>
            <input type="text" value={draft.reason || ''} onChange={(e) => set('reason', e.target.value)} placeholder="เช่น ส่งคืนสินค้า, ลดราคา, ปรับยอดผิดพลาด" />
          </div>
          <div className="col">
            <label>Note</label>
            <input type="text" value={draft.note || ''} onChange={(e) => set('note', e.target.value)} />
          </div>
          <div className="col">
            <label>VAT</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 400 }}>
                <input type="checkbox" checked={!!draft.useVat} onChange={(e) => set('useVat', e.target.checked)} />
                Use VAT
              </label>
              <select value={draft.vatType || 'exclusive'} onChange={(e) => set('vatType', e.target.value)} disabled={!draft.useVat}>
                <option value="exclusive">Exclusive (แยก VAT)</option>
                <option value="inclusive">Inclusive (รวม VAT)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="table-section" style={{ marginTop: '1.5rem' }}>
          <div className="table-header">
            <span>Items</span>
            {canWrite && (
              <button className="btn btn-outline btn-sm" onClick={addItem}>
                <Plus size={16} /> Add Item
              </button>
            )}
          </div>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '4%' }}>#</th>
                <th>Product / Description</th>
                <th style={{ width: '10%' }}>Unit</th>
                <th className="text-end" style={{ width: '10%' }}>Qty</th>
                <th className="text-end" style={{ width: '12%' }}>Unit Price</th>
                <th className="text-end" style={{ width: '12%' }}>Amount</th>
                <th className="text-center" style={{ width: '6%' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {draft.items.map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    <select value={it.productId || ''} onChange={(e) => setItem(i, 'productId', e.target.value)} style={{ marginBottom: 4 }}>
                      <option value="">-- เลือกสินค้า (optional) --</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                    </select>
                    <br />
                    <input type="text" value={it.productName || ''} onChange={(e) => setItem(i, 'productName', e.target.value)} placeholder="Description" />
                  </td>
                  <td>
                    <input type="text" value={it.unit || ''} onChange={(e) => setItem(i, 'unit', e.target.value)} />
                  </td>
                  <td className="text-end">
                    <input type="number" step="0.01" value={it.qty ?? 0} onChange={(e) => setItem(i, 'qty', e.target.value)} />
                  </td>
                  <td className="text-end">
                    <input type="number" step="0.01" value={it.unitPrice ?? 0} onChange={(e) => setItem(i, 'unitPrice', e.target.value)} />
                  </td>
                  <td className="text-end">{money(it.amount)}</td>
                  <td className="text-center">
                    <button className="btn btn-outline btn-sm" onClick={() => removeItem(i)} disabled={!canWrite} style={{ color: '#dc2626' }}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ minWidth: 260 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>VAT {(VAT_RATE * 100).toFixed(0)}%</span><span>{money(totals.vat)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>Total</span><span>{money(totals.total)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ========== PRINT ==========
export function CreditDebitNotePrint({ doc, company, formatDateTH, onBack, onPrint }) {
  const info = CDN_TYPES[doc.type] || CDN_TYPES.credit;
  const accent = getDocThemeColor(company, THEME_KEY);
  const vatRate = company.vatRate || '7.00';
  const vatOn = doc.useVat !== false;
  const subtotal = Number(doc.subtotal || 0);
  const vat = Number(doc.vat || 0);
  const total = Number(doc.total || 0);

  const rows = [
    [doc.vatType === 'inclusive' && vatOn ? 'ยอดรวม (ก่อน VAT)' : 'รวมเป็นเงิน', money(doc.vatType === 'inclusive' && vatOn ? total - vat : subtotal)],
    ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    [doc.type === 'debit' ? 'ยอดเพิ่มหนี้สุทธิ' : 'ยอดลดหนี้สุทธิ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', doc.no],
    ['วันที่', doc.date ? formatDateTH(doc.date) : ''],
    ['อ้างอิงใบแจ้งหนี้', doc.invoiceNo],
    ['เหตุผล', doc.reason],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} />
      </div>
      <DocCopies accent={accent}>
        <DocHeader
          company={company}
          customer={{ name: doc.customerName, address: doc.customerAddress, taxId: doc.customerTaxId }}
          title={info.th}
          titleEn={info.label}
          meta={meta}
          accent={accent}
        />

        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(doc.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{money(it.unitPrice)}</td>
                <td className="text-end">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {doc.note && <div className="mt-2 text-muted">หมายเหตุ: {doc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>

        <SignatureFooter
          leftName={doc.customerName}
          leftRole="ผู้รับเอกสาร"
          rightName={company.name_th}
          rightRole={`ผู้ออก${info.th}`}
        />
      </DocCopies>
    </>
  );
}
