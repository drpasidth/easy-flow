import React, { useState } from 'react';
import { Plus, Edit, Trash2, Save, ArrowLeft, Printer, Receipt, RotateCcw } from 'lucide-react';
import { useAuth } from './AuthGate';
import Pagination, { usePagination } from './Pagination';
import { themeStyle } from '../utils/docTheme';
import { INV_STATUS_LABELS, INV_STATUS_BADGE } from './Invoices';
import NewContactModal from './NewContactModal';
import ActionMenu from './ActionMenu';

export const QT_STATUS_LABELS = {
  draft: 'ร่าง',
  sent: 'ส่งให้ลูกค้าแล้ว',
  accepted: 'ลูกค้าตอบรับ',
  rejected: 'ปฏิเสธ',
};

const QT_STATUS_BADGE = {
  draft: 'badge-draft',
  sent: 'badge-partial',
  accepted: 'badge-confirmed',
  rejected: 'badge-cancelled',
};

const blankItem = () => ({ productId: '', productName: '', productCode: '', unit: '', description: '', qty: 1, unitPrice: 0, amount: 0 });

export const blankQuotation = (formatDate) => ({
  customerId: '', qtdate: formatDate(new Date()), validUntil: '',
  salespersonId: '', useVat: true, vatType: 'exclusive',
  discountType: 'amount', discountInput: 0,
  projectName: '', paymentTerms: '', note: '', status: 'draft',
  items: [blankItem()],
});

export function QuotationsList({ quotations, invoices = [], formatDateTH, formatCurrency, onAdd, onEdit, onPrint, onDelete, onConvertToInvoice, onRevertConversion, onConvertToSalesOrder }) {
  const { can } = useAuth();
  const canCreate = can('quotations', 'create');
  const canEdit = can('quotations', 'edit');
  const canDelete = can('quotations', 'delete');
  const canInvoice = can('invoices', 'create');
  const canSalesOrder = can('sales_orders', 'create');
  const pg = usePagination(quotations);
  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Quotations (ใบเสนอราคา)</div>
        {canCreate && (
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={18} /> Create Quotation
          </button>
        )}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Valid until</th>
              <th className="text-end">Total</th>
              <th>Status</th>
              <th>Invoice / Receipt</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {quotations.length === 0 ? (
              <tr><td colSpan={8} className="text-center text-muted">No quotations</td></tr>
            ) : pg.pageItems.map((qt) => {
              const inv = qt.invoiceNo ? invoices.find((x) => x.no === qt.invoiceNo) : null;
              return (
              <tr key={qt.id}>
                <td>{qt.no}</td>
                <td>{formatDateTH(qt.qtdate)}</td>
                <td>{qt.customerName}</td>
                <td>{qt.validUntil ? formatDateTH(qt.validUntil) : '—'}</td>
                <td className="text-end">{formatCurrency(qt.total)}</td>
                <td><span className={`badge ${QT_STATUS_BADGE[qt.status] || 'badge-draft'}`}>{QT_STATUS_LABELS[qt.status]}</span></td>
                <td>
                  {qt.invoiceNo ? (
                    <>
                      <div>
                        {qt.invoiceNo}{' '}
                        {inv
                          ? <span className={`badge ${INV_STATUS_BADGE[inv.status] || 'badge-draft'}`}>{INV_STATUS_LABELS[inv.status] || inv.status}</span>
                          : <span className="text-muted">(ไม่พบ)</span>}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.85em' }}>
                        Receipt: {inv?.receiptNo || '—'}
                      </div>
                    </>
                  ) : <span className="text-muted">—</span>}
                </td>
                <td className="text-center">
                  <ActionMenu items={[
                    {
                      label: 'Print',
                      icon: <Printer size={16} />,
                      onClick: () => onPrint(qt),
                    },
                    canSalesOrder && onConvertToSalesOrder && {
                      label: qt.soNo ? `SO: ${qt.soNo}` : 'Create Sales Order',
                      onClick: () => onConvertToSalesOrder(qt),
                      disabled: !!qt.soNo,
                      title: qt.soNo ? `สร้างแล้ว: ${qt.soNo}` : 'Create Sales Order',
                    },
                    canInvoice && {
                      label: qt.invoiceNo ? 'Converted' : 'Convert to Invoice',
                      icon: <Receipt size={16} />,
                      onClick: () => onConvertToInvoice(qt),
                      disabled: !!qt.invoiceNo,
                      title: qt.invoiceNo ? `แปลงแล้ว: ${qt.invoiceNo}` : 'Convert to Invoice',
                    },
                    canInvoice && onRevertConversion && {
                      label: 'Reset',
                      icon: <RotateCcw size={16} />,
                      onClick: () => onRevertConversion(qt),
                      disabled: !qt.invoiceNo,
                      title: qt.invoiceNo ? `Reset: ยกเลิกการแปลงเป็น ${qt.invoiceNo}` : 'ยังไม่ได้แปลงเป็นใบแจ้งหนี้',
                    },
                    canEdit && {
                      label: 'Edit',
                      icon: <Edit size={16} />,
                      onClick: () => onEdit(qt),
                    },
                    canDelete && {
                      label: 'Delete',
                      icon: <Trash2 size={16} />,
                      onClick: () => onDelete(qt.id),
                      danger: true,
                    },
                  ]} />
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination pg={pg} />
      </div>
    </div>
  );
}

// quotation = existing record to edit, or null to create a new one.
// onSave receives the full record (totals included); App assigns id/no.
export function QuotationForm({ quotation, customers, employees, products, formatDate, formatCurrency, computeTotals, onSave, onCancel, onSaveContact, theme, docNoMode }) {
  const [local, setLocal] = useState(() => (quotation
    ? { ...quotation, items: quotation.items.map((it) => ({ ...it })) }
    : blankQuotation(formatDate)));
  // Manual numbering (new quotations only): the typed number is checked when saving.
  const [manualNo, setManualNo] = useState('');
  const [error, setError] = useState('');
  const [showContact, setShowContact] = useState(false);
  const handleNewContact = (rec) => {
    const saved = onSaveContact ? onSaveContact(rec) : null;
    setShowContact(false);
    if (saved) set('customerId', saved.id);
  };
  const { can } = useAuth();
  const canWrite = quotation ? can('quotations', 'edit') : can('quotations', 'create');

  const set = (field, value) => setLocal((prev) => ({ ...prev, [field]: value }));

  const setItem = (index, field, value) => setLocal((prev) => {
    const items = prev.items.map((it, i) => (i === index ? { ...it, [field]: value } : it));
    return { ...prev, items };
  });

  // Item code: an exact product code fills name, unit, description and price from the product list.
  // Any other code (or none) is kept as typed, so items that are not in stock can be entered by hand.
  const setItemCode = (index, code) => setLocal((prev) => {
    const wanted = code.trim().toLowerCase();
    const p = wanted ? products.find((x) => String(x.code || '').trim().toLowerCase() === wanted) : null;
    const items = prev.items.map((it, i) => {
      if (i !== index) return it;
      if (!p) return { ...it, productId: '', productCode: code };
      return {
        ...it,
        productId: p.id, productCode: p.code, productName: p.name, unit: p.unit || '',
        description: p.name, unitPrice: p.price || 0, amount: Number(it.qty || 0) * Number(p.price || 0),
      };
    });
    return { ...prev, items };
  });

  const changeQtyOrPrice = (index, field, value) => setLocal((prev) => {
    const items = prev.items.map((it, i) => {
      if (i !== index) return it;
      const next = { ...it, [field]: value };
      next.amount = Number(next.qty || 0) * Number(next.unitPrice || 0);
      return next;
    });
    return { ...prev, items };
  });

  const addItem = () => setLocal((prev) => ({ ...prev, items: [...prev.items, blankItem()] }));
  const removeItem = (index) => setLocal((prev) => (prev.items.length === 1
    ? prev
    : { ...prev, items: prev.items.filter((_, i) => i !== index) }));

  const totals = computeTotals(local.items, local.discountType, local.discountInput, 0, local.useVat, local.vatType);
  const customer = customers.find((c) => c.id === local.customerId);

  const handleSave = () => {
    if (!local.customerId) return setError('กรุณาเลือกลูกค้า');
    if (!local.items.some((it) => it.productId || it.productName)) return setError('กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ');
    setError('');
    const salesperson = employees.find((e) => e.id === local.salespersonId);
    onSave({
      ...local,
      manualNo,
      customerName: customer ? customer.name : '',
      customerTaxId: customer ? customer.taxId : '',
      customerAddress: customer ? customer.address : '',
      salespersonName: salesperson ? salesperson.name : '',
      items: local.items.filter((it) => it.productName || it.productId),
      discountAmount: totals.discount,
      subtotal: totals.subtotal,
      vat: totals.vat,
      total: totals.total,
    });
  };

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">{quotation ? `Edit Quotation ${quotation.no}` : 'Create Quotation'}</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          {canWrite && (
            <button className="btn btn-success" onClick={handleSave}>
              <Save size={18} /> Save Quotation
            </button>
          )}
        </div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card">
        {!quotation && docNoMode === 'manual' && (
          <div className="row-2" style={{ marginBottom: '1rem' }}>
            <div className="col">
              <label>Quotation Number</label>
              <input type="text" value={manualNo} placeholder="เช่น QT-0001" onChange={(e) => setManualNo(e.target.value)} />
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
              {onSaveContact && canWrite && (
                <button type="button" className="btn btn-outline" onClick={() => setShowContact(true)}>+ Contact</button>
              )}
            </div>
            {customer && (
              <div className="meta-line">Tax ID: {customer.taxId || '—'} &nbsp;|&nbsp; Address: {customer.address || '—'}</div>
            )}
            {showContact && <NewContactModal defaultType="customer" onSave={handleNewContact} onClose={() => setShowContact(false)} />}
          </div>
          <div className="col">
            <label>Quotation Date</label>
            <input type="date" value={local.qtdate} onChange={(e) => set('qtdate', e.target.value)} />
          </div>
          <div className="col">
            <label>Valid Until</label>
            <input type="date" value={local.validUntil || ''} onChange={(e) => set('validUntil', e.target.value)} />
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
          <div className="col">
            <label>Status</label>
            <select value={local.status} onChange={(e) => set('status', e.target.value)}>
              {Object.entries(QT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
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
            {canWrite && (
              <button className="btn btn-outline btn-sm" onClick={addItem}>
                <Plus size={16} /> Add Item
              </button>
            )}
          </div>
          <datalist id="qt-product-codes">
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
                      list="qt-product-codes"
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
                    <button className="btn btn-outline btn-sm" onClick={() => removeItem(i)} disabled={!canWrite} title="Remove" style={{ color: '#dc2626' }}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '1.5rem', marginLeft: 'auto', maxWidth: 360 }}>
          <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
          <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><span>-{formatCurrency(totals.discount)}</span></div>
          <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>VAT</span><span>{formatCurrency(totals.vat)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em' }}><span>Total</span><span>{formatCurrency(totals.total)}</span></div>
        </div>
      </div>
    </div>
  );
}
