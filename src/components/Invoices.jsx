import React, { useState } from 'react';
import ActionMenu from './ActionMenu';
import { Printer, Trash2, Receipt, Plus, Save, ArrowLeft, RotateCcw, Truck, Pencil } from 'lucide-react';
import { useAuth } from './AuthGate';
import Pagination, { usePagination } from './Pagination';
import { PrintToolbar, DocHeader, Totals, SignatureFooter } from './PrintDocuments';
import DocCopies from './DocCopies';
import { bahttext } from '../utils/bahttext';
import { themeStyle, getDocThemeColor } from '../utils/docTheme';
import PostJVModal from './PostJVModal';
import NewContactModal from './NewContactModal';

// Invoices are created from a quotation ("Convert to Invoice"). Creating a receipt marks them paid.
export const INV_STATUS_LABELS = {
  unpaid: 'ยังไม่ชำระ',
  paid: 'ชำระแล้ว',
};

export const INV_STATUS_BADGE = {
  unpaid: 'badge-invoiced',
  paid: 'badge-confirmed',
};

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function InvoicesList({ invoices, formatDateTH, formatCurrency, onAdd, onEdit, onPrint, onPrintPreprint, onConvertToReceipt, onDelete, onResetReceipt, onPostJV, onCreateDeliveryNote, accounts }) {
  const { can } = useAuth();
  const canCreate = can('receipts', 'create');
  const canCreateDN = can('delivery_notes', 'create');
  const canAdd = can('invoices', 'create');
  const canDelete = can('invoices', 'delete');
  const canDeleteReceipt = can('receipts', 'delete');
  const pg = usePagination(invoices);
  const [jvInvoice, setJvInvoice] = useState(null);
  return (
    <div className="page">
      {jvInvoice && onPostJV && (
        <PostJVModal
          invoice={jvInvoice}
          accounts={accounts || []}
          onCancel={() => setJvInvoice(null)}
          onConfirm={(edited) => {
            onPostJV(jvInvoice, edited);
            setJvInvoice(null);
          }}
        />
      )}
      <div className="page-header">
        <div className="page-title">Invoices (ใบแจ้งหนี้)</div>
        {canAdd && onAdd && (
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={18} /> Create Invoice
          </button>
        )}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Quotation</th>
              <th>Customer</th>
              <th>Due date</th>
              <th className="text-end">Total</th>
              <th>Status</th>
              <th>Receipt</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr><td colSpan={9} className="text-center text-muted">No invoices</td></tr>
            ) : pg.pageItems.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.no}</td>
                <td>{formatDateTH(inv.invdate)}</td>
                <td>{inv.quotationNo || '—'}</td>
                <td>{inv.customerName}</td>
                <td>{inv.dueDate ? formatDateTH(inv.dueDate) : '—'}</td>
                <td className="text-end">{formatCurrency(inv.total)}</td>
                <td><span className={`badge ${INV_STATUS_BADGE[inv.status] || 'badge-draft'}`}>{INV_STATUS_LABELS[inv.status] || inv.status}</span></td>
                <td>
                  {inv.receiptNo ? (
                    <>
                      <div>{inv.receiptNo} <span className="badge badge-confirmed">Issued</span></div>
                    </>
                  ) : <span className="text-muted">—</span>}
                </td>
                <td className="text-center">
                  <ActionMenu items={[
                    onPostJV && {
                      label: inv.jvNo ? 'Posted to JV' : 'Post to JV',
                      icon: <Receipt size={16} />,
                      onClick: () => setJvInvoice(inv),
                      disabled: !!inv.jvNo,
                      title: inv.jvNo ? `Posted to JV: ${inv.jvNo}` : 'Post to JV',
                    },
                    onEdit && {
                      label: 'Edit',
                      icon: <Pencil size={16} />,
                      onClick: () => onEdit(inv),
                      disabled: inv.status === 'paid' || !!inv.jvNo,
                      title: inv.status === 'paid' ? 'แก้ไขไม่ได้: ออกใบเสร็จแล้ว' : inv.jvNo ? `แก้ไขไม่ได้: ลงบัญชีแล้ว (${inv.jvNo})` : 'Edit',
                    },
                    {
                      label: 'Print',
                      icon: <Printer size={16} />,
                      onClick: () => onPrint(inv),
                    },
                    onPrintPreprint && {
                      label: 'Print on pre-printed form',
                      icon: <Printer size={16} />,
                      onClick: () => onPrintPreprint(inv),
                      title: 'พิมพ์ลงฟอร์มสำเร็จรูป (ฟอร์มคาร์บอน 4 ชุด)',
                    },
                    canCreateDN && onCreateDeliveryNote && {
                      label: 'Delivery Note',
                      icon: <Truck size={16} />,
                      onClick: () => onCreateDeliveryNote(inv),
                    },
                    canCreate && {
                      label: inv.status === 'paid' ? 'Converted' : 'Convert to Receipt',
                      onClick: () => onConvertToReceipt(inv),
                      disabled: inv.status === 'paid',
                      title: inv.status === 'paid' ? `แปลงแล้ว: ${inv.receiptNo}` : 'Convert to Receipt',
                    },
                    canDeleteReceipt && onResetReceipt && {
                      label: 'Reset',
                      icon: <RotateCcw size={16} />,
                      onClick: () => onResetReceipt(inv),
                      disabled: inv.status !== 'paid',
                      title: inv.status === 'paid' ? `Reset: ยกเลิกใบเสร็จ ${inv.receiptNo}` : 'ยังไม่ได้ออกใบเสร็จ',
                    },
                    canDelete && {
                      label: 'Delete',
                      icon: <Trash2 size={16} />,
                      onClick: () => onDelete(inv.id),
                      disabled: inv.status === 'paid',
                      title: inv.status === 'paid' ? 'ลบไม่ได้: ออกใบเสร็จแล้ว' : 'Delete',
                      danger: true,
                    },
                  ]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pg} />
      </div>
    </div>
  );
}

const blankInvoiceItem = () => ({ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 });

// Create a new invoice directly (not from a quotation). App assigns id/no/status.
// initial: optional starting values (e.g. copied from a quotation). sourceQuotationNo: shown in the title.
export function InvoiceForm({ customers, employees, products, formatDate, formatCurrency, computeTotals, onSave, onCancel, onSaveContact, initial, sourceQuotationNo, editNo, theme, docNoMode }) {
  const [local, setLocal] = useState(() => ({
    customerId: '', invdate: formatDate(new Date()), dueDate: '',
    salespersonId: '', projectName: '', paymentTerms: '', note: '',
    useVat: true, vatType: 'exclusive', discountType: 'amount', discountInput: 0,
    items: [blankInvoiceItem()],
    ...(initial || {}),
  }));
  // Manual numbering (new invoices only): the typed number is checked when saving.
  const [manualNo, setManualNo] = useState('');
  const [error, setError] = useState('');
  const [showContact, setShowContact] = useState(false);

  const set = (field, value) => setLocal((prev) => ({ ...prev, [field]: value }));

  const handleNewContact = (rec) => {
    const saved = onSaveContact ? onSaveContact(rec) : null;
    setShowContact(false);
    if (saved) set('customerId', saved.id);
  };

  const setItems = (fn) => setLocal((prev) => ({ ...prev, items: fn(prev.items) }));

  // Item code: an exact product code fills name, unit, description and price from the product list.
  // Any other code (or none) is kept as typed, so items not in stock can be entered by hand.
  const setItemCode = (index, code) => setItems((items) => items.map((it, i) => {
    if (i !== index) return it;
    const wanted = code.trim().toLowerCase();
    const p = wanted ? products.find((x) => String(x.code || '').trim().toLowerCase() === wanted) : null;
    if (!p) return { ...it, productId: '', productCode: code };
    return {
      ...it,
      productId: p.id, productCode: p.code, productName: p.name, unit: p.unit || '',
      description: p.name, unitPrice: p.price || 0, amount: Number(it.qty || 0) * Number(p.price || 0),
    };
  }));

  const setItem = (index, field, value) => setItems((items) => items.map((it, i) => (i === index ? { ...it, [field]: value } : it)));

  const changeQtyOrPrice = (index, field, value) => setItems((items) => items.map((it, i) => {
    if (i !== index) return it;
    const next = { ...it, [field]: value };
    next.amount = Number(next.qty || 0) * Number(next.unitPrice || 0);
    return next;
  }));

  const addItem = () => setItems((items) => [...items, blankInvoiceItem()]);
  const removeItem = (index) => setItems((items) => (items.length === 1 ? items : items.filter((_, i) => i !== index)));

  const totals = computeTotals(local.items, local.discountType, local.discountInput, 0, local.useVat, local.vatType);
  const customer = customers.find((c) => c.id === local.customerId);

  const handleSave = () => {
    if (!local.customerId) return setError('กรุณาเลือกลูกค้า');
    const items = local.items.filter((it) => it.productName || it.productId);
    if (items.length === 0) return setError('กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ');
    setError('');
    const salesperson = employees.find((e) => e.id === local.salespersonId);
    onSave({
      manualNo,
      invdate: local.invdate,
      dueDate: local.dueDate,
      quotationNo: '',
      customerId: local.customerId,
      customerName: customer ? customer.name : '',
      customerTaxId: customer ? customer.taxId : '',
      customerAddress: customer ? customer.address : '',
      salespersonId: local.salespersonId,
      salespersonName: salesperson ? salesperson.name : '',
      projectName: local.projectName,
      paymentTerms: local.paymentTerms,
      note: local.note,
      useVat: local.useVat,
      vatType: local.vatType,
      discountType: local.discountType,
      discountInput: local.discountInput,
      discountAmount: totals.discount,
      items,
      subtotal: totals.subtotal,
      vat: totals.vat,
      total: totals.total,
    });
  };

  const row = (label, value) => (
    <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{label}</span><span>{value}</span></div>
  );

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">{editNo ? `Edit Invoice ${editNo}` : sourceQuotationNo ? `Create Invoice from ${sourceQuotationNo}` : 'Create Invoice'}</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          <button className="btn btn-success" onClick={handleSave}>
            <Save size={18} /> Save Invoice
          </button>
        </div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card">
        {!editNo && docNoMode === 'manual' && (
          <div className="row-2" style={{ marginBottom: '1rem' }}>
            <div className="col">
              <label>Invoice Number</label>
              <input type="text" value={manualNo} placeholder="เช่น IV-0001" onChange={(e) => setManualNo(e.target.value)} />
            </div>
          </div>
        )}
        <div className="row-2">
          <div className="col">
            <label>Customer</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <select style={{ flex: 1 }} value={local.customerId} onChange={(e) => set('customerId', e.target.value)}>
                <option value="">-- Select Customer --</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {onSaveContact && (
                <button type="button" className="btn btn-outline" onClick={() => setShowContact(true)}>+ Contact</button>
              )}
            </div>
            {customer && (
              <div className="meta-line">Tax ID: {customer.taxId || '—'} &nbsp;|&nbsp; Address: {customer.address || '—'}</div>
            )}
            {showContact && <NewContactModal defaultType="customer" onSave={handleNewContact} onClose={() => setShowContact(false)} />}
          </div>
          <div className="col">
            <label>Invoice Date</label>
            <input type="date" value={local.invdate} onChange={(e) => set('invdate', e.target.value)} />
          </div>
          <div className="col">
            <label>Due Date</label>
            <input type="date" value={local.dueDate || ''} onChange={(e) => set('dueDate', e.target.value)} />
          </div>
          <div className="col">
            <label>Salesperson</label>
            <select value={local.salespersonId} onChange={(e) => set('salespersonId', e.target.value)}>
              <option value="">--</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
        </div>

        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>VAT Type</label>
            <select value={local.useVat ? '1' : '0'} onChange={(e) => set('useVat', e.target.value === '1')}>
              <option value="1">With VAT (7%)</option>
              <option value="0">No VAT</option>
            </select>
            {local.useVat && (
              <select value={local.vatType} onChange={(e) => set('vatType', e.target.value)} style={{ marginTop: '0.5rem' }}>
                <option value="exclusive">Exclusive VAT</option>
                <option value="inclusive">Inclusive VAT</option>
              </select>
            )}
          </div>
          <div className="col">
            <label>Discount Type</label>
            <select value={local.discountType} onChange={(e) => set('discountType', e.target.value)}>
              <option value="amount">Amount (บาท)</option>
              <option value="percent">Percent (%)</option>
            </select>
          </div>
          <div className="col">
            <label>Discount {local.discountType === 'percent' ? '(%)' : '(บาท)'}</label>
            <input type="number" step="0.01" value={local.discountInput || 0} onChange={(e) => set('discountInput', e.target.value)} />
          </div>
        </div>

        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Project Name</label>
            <input type="text" value={local.projectName || ''} onChange={(e) => set('projectName', e.target.value)} />
          </div>
          <div className="col">
            <label>Payment Terms</label>
            <input type="text" value={local.paymentTerms || ''} onChange={(e) => set('paymentTerms', e.target.value)} />
          </div>
          <div className="col">
            <label>Note</label>
            <input type="text" value={local.note || ''} onChange={(e) => set('note', e.target.value)} />
          </div>
        </div>

        <div className="table-section" style={{ marginTop: '1.5rem' }}>
          <div className="table-header">
            <span>Items</span>
            <button className="btn btn-outline btn-sm" onClick={addItem}>
              <Plus size={16} /> Add Item
            </button>
          </div>
          <datalist id="inv-product-codes">
            {products.map((p) => <option key={p.id} value={p.code}>{p.name}</option>)}
          </datalist>
          <div className="meta-line" style={{ marginBottom: 4 }}>
            พิมพ์รหัสสินค้าเพื่อดึงข้อมูลจากสต็อก หรือไม่ใส่รหัสแล้วพิมพ์ชื่อสินค้า/บริการเองได้ (ไม่ตัดสต็อก)
          </div>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>#</th>
                <th style={{ width: '12%' }}>Code</th>
                <th>Product / Description</th>
                <th className="text-end" style={{ width: '10%' }}>Qty</th>
                <th style={{ width: '10%' }}>Unit</th>
                <th className="text-end" style={{ width: '15%' }}>Unit Price</th>
                <th className="text-end" style={{ width: '15%' }}>Amount</th>
                <th className="text-center" style={{ width: '8%' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {local.items.map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    <input
                      list="inv-product-codes"
                      placeholder="รหัส (ถ้ามี)"
                      value={it.productCode || ''}
                      onChange={(e) => setItemCode(i, e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      placeholder="ชื่อสินค้า/บริการ"
                      value={it.productName || ''}
                      onChange={(e) => setItem(i, 'productName', e.target.value)}
                    />
                    <textarea
                      rows={2}
                      placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                      value={it.description || ''}
                      onChange={(e) => setItem(i, 'description', e.target.value)}
                      style={{ marginTop: 4, width: '100%' }}
                    />
                  </td>
                  <td><input type="number" min="0" value={it.qty} onChange={(e) => changeQtyOrPrice(i, 'qty', e.target.value)} /></td>
                  <td><input value={it.unit || ''} onChange={(e) => setItem(i, 'unit', e.target.value)} /></td>
                  <td><input type="number" step="0.01" value={it.unitPrice} onChange={(e) => changeQtyOrPrice(i, 'unitPrice', e.target.value)} /></td>
                  <td className="text-end">{formatCurrency(it.amount)}</td>
                  <td className="text-center">
                    <button className="btn btn-outline btn-sm" onClick={() => removeItem(i)} title="Remove" style={{ color: '#dc2626' }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '1.5rem', marginLeft: 'auto', maxWidth: 360 }}>
          {row('Subtotal', formatCurrency(totals.subtotal))}
          {row('Discount', `-${formatCurrency(totals.discount)}`)}
          {row('VAT', formatCurrency(totals.vat))}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em' }}><span>Total</span><span>{formatCurrency(totals.total)}</span></div>
        </div>
      </div>
    </div>
  );
}

export function InvoicePrint({ inv, company, formatDateTH, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'invoice');
  const vatOn = inv.useVat !== false;
  const inclusive = vatOn && inv.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(inv.subtotal || 0);
  const discount = Number(inv.discountAmount || 0);
  const vat = Number(inv.vat || 0);
  const total = Number(inv.total || 0);

  const rows = inclusive
    ? [
      ['ราคารวม (รวม VAT)', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ', money(total), true],
    ]
    : [
      ['รวมก่อนส่วนลด', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['ยอดรวมสุทธิ', money(total), true],
    ];

  const meta = [
    ['เลขที่เอกสาร', inv.no],
    ['วันที่', inv.invdate ? formatDateTH(inv.invdate) : ''],
    ['ครบกำหนด', inv.dueDate ? formatDateTH(inv.dueDate) : '—'],
    ['อ้างอิงใบเสนอราคา', inv.quotationNo],
    ['ชื่อโครงการ', inv.projectName],
    ['พนักงานขาย', inv.salespersonName],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} />
      </div>
      <DocCopies accent={accent}>
        <DocHeader
          company={company}
          customer={{ name: inv.customerName, address: inv.customerAddress, taxId: inv.customerTaxId }}
          title="ใบกำกับภาษี/ใบแจ้งหนี้"
          titleEn="Invoice"
          meta={meta}
          accent={accent}
          showCopyStamps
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
            {(inv.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.unitPrice) : ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.amount) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {inv.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>เงื่อนไขชำระเงิน:</span><br />{inv.paymentTerms}
              </div>
            )}
            {inv.note && <div className="mt-2 text-muted">หมายเหตุ: {inv.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>

        <SignatureFooter
          leftName={inv.customerName}
          leftRole="ผู้รับวางบิล"
          rightName={company.name_th}
          rightRole="ผู้ออกใบกำกับภาษี/ใบแจ้งหนี้"
        />
      </DocCopies>
    </>
  );
}
