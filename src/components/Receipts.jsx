import React from 'react';
import { Trash2, Printer, Plus, Save, ArrowLeft, Edit } from 'lucide-react';
import { useAuth } from './AuthGate';
import Pagination, { usePagination } from './Pagination';
import { PrintToolbar, DocHeader, Totals, SignatureFooter } from './PrintDocuments';
import DocCopies from './DocCopies';
import { bahttext } from '../utils/bahttext';
import { themeStyle, getDocThemeColor } from '../utils/docTheme';
import PostJVModal from './PostJVModal';
import { buildReceiptJournalLines } from '../data/chartOfAccounts';

// Receipts are created from an unpaid invoice (Create Receipt). Deleting a receipt reopens its invoice.
export const RC_METHOD_LABELS = {
  cash: 'เงินสด',
  transfer: 'โอนเงิน',
  cheque: 'เช็ค',
  credit_card: 'บัตรเครดิต',
};

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Paid when the amount received plus deductions covers the receipt total. Older receipts without this data count as Paid.
export function receiptPaymentStatus(rc) {
  if (rc.receivedAmount == null) return 'paid';
  const deducted = (rc.deductions || []).reduce((s, d) => s + (Number(d.amount) || 0), 0);
  return Number(rc.receivedAmount) + deducted + 0.005 >= Number(rc.total || 0) ? 'paid' : 'partial';
}
const STATUS_LABELS = { paid: 'Paid', partial: 'Partial' };
const STATUS_COLORS = { paid: '#15803d', partial: '#b45309' };

export function ReceiptsList({ receipts, formatDateTH, formatCurrency, onAdd, onEdit, onPrint, onDelete, onPostJV, accounts }) {
  const { can } = useAuth();
  const canDelete = can('receipts', 'delete');
  const canCreate = can('receipts', 'create');
  const canEdit = can('receipts', 'edit');
  const pg = usePagination(receipts);
  const [jvReceipt, setJvReceipt] = React.useState(null);
  return (
    <div className="page">
      {jvReceipt && onPostJV && (
        <PostJVModal
          invoice={jvReceipt}
          accounts={accounts || []}
          buildLines={buildReceiptJournalLines}
          subtitle="รับชำระเงินจากใบเสร็จ · จะถูกบันทึกเป็น VJ รอการโพสต์"
          defaultDescription={`รับชำระจาก ${jvReceipt.customerName || ''}`.trim()}
          onCancel={() => setJvReceipt(null)}
          onConfirm={(edited) => {
            onPostJV(jvReceipt, edited);
            setJvReceipt(null);
          }}
        />
      )}
      <div className="page-header">
        <div className="page-title">Receipts (ใบเสร็จรับเงิน)</div>
        {canCreate && onAdd && (
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={18} /> Create Receipt
          </button>
        )}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Date</th>
              <th>Invoice</th>
              <th>Customer</th>
              <th>Payment</th>
              <th>Account</th>
              <th className="text-end">Amount</th>
              <th>Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {receipts.length === 0 ? (
              <tr><td colSpan={10} className="text-center text-muted">No receipts</td></tr>
            ) : pg.pageItems.map((rc) => {
              const status = receiptPaymentStatus(rc);
              return (
              <tr key={rc.id}>
                <td>{rc.no}</td>
                <td>{formatDateTH(rc.rcdate)}</td>
                <td>{rc.invoiceNo}</td>
                <td>{rc.customerName}</td>
                <td>{RC_METHOD_LABELS[rc.method] || rc.method || '—'}</td>
                <td>{rc.accountName || rc.accountCode || '—'}</td>
                <td className="text-end">{formatCurrency(rc.total)}</td>
                <td style={{ color: STATUS_COLORS[status], fontWeight: 600 }}>{STATUS_LABELS[status]}</td>
                <td className="text-center">
                  {onPostJV && (
                    <button
                      className={rc.jvNo ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm'}
                      onClick={() => setJvReceipt(rc)}
                      disabled={!!rc.jvNo}
                      title={rc.jvNo ? `Posted to JV: ${rc.jvNo}` : 'Post to JV'}
                      style={{ marginRight: 6 }}
                    >
                      {rc.jvNo ? 'Posted to JV' : 'Post to JV'}
                    </button>
                  )}
                  {canEdit && onEdit && (
                    <button className="btn btn-outline btn-sm" onClick={() => onEdit(rc)} title="Edit / Record payment">
                      <Edit size={16} />
                    </button>
                  )}
                  <button className="btn btn-outline btn-sm" onClick={() => onPrint(rc)} title="Print">
                    <Printer size={16} />
                  </button>
                  {canDelete && (
                    <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => onDelete(rc.id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  )}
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

// Create a receipt from an unpaid invoice. App assigns the receipt no. and marks the invoice paid.
// presetInvoice: optional unpaid invoice to start with (from "Convert to Receipt" on the invoice list).
// editing: an existing receipt. Its invoice is fixed and only the payment details (date, method, note) change.
// Cash and bank accounts a receipt can be deposited into (postable asset accounts 1100–1129).
export const isCashOrBankAccount = (a) => !!a && a.postable !== false && a.type === 'asset' && /^11[0-2]\d$/.test(String(a.code));

// Cash on hand (1110) vs bank accounts. Cash payments always deposit to cash on hand.
const isCashOnHand = (a) => String(a.code) === '1110' || /เงินสด|cash on hand/i.test(`${a.nameTh || ''} ${a.nameEn || ''}`);

export function ReceiptForm({ invoices, accounts = [], formatDate, formatCurrency, onSave, onCancel, presetInvoice, editing, theme }) {
  const unpaid = invoices.filter((inv) => inv.status !== 'paid');
  const choices = editing ? invoices.filter((inv) => inv.no === editing.invoiceNo) : unpaid;
  const cashBankAccounts = accounts.filter(isCashOrBankAccount);
  const cashAccounts = cashBankAccounts.filter(isCashOnHand);
  const bankAccounts = cashBankAccounts.filter((a) => !isCashOnHand(a));
  const expenseAccounts = accounts.filter((a) => a.postable !== false && a.type === 'expense');
  const [invoiceId, setInvoiceId] = React.useState(() => {
    if (editing) return String(choices[0]?.id ?? '');
    return presetInvoice ? String(presetInvoice.id) : '';
  });
  const [rcdate, setRcdate] = React.useState(() => editing?.rcdate || formatDate(new Date()));
  const [method, setMethod] = React.useState(() => editing?.method || 'cash');
  const [note, setNote] = React.useState(() => editing?.note || '');
  const [bankCode, setBankCode] = React.useState(() => editing?.accountCode || '');
  // Cash payments always go to Cash on hand; other methods use the selected bank account.
  const depositCode = method === 'cash'
    ? (cashAccounts[0]?.code || '')
    : (bankCode && bankAccounts.some((a) => String(a.code) === String(bankCode)) ? bankCode : (bankAccounts[0]?.code || ''));
  // Deductions taken before the money reaches the bank (bank fee, other expenses), each with an expense account.
  const [deductions, setDeductions] = React.useState(() => (editing?.deductions || []).map((d, i) => ({
    key: i, accountCode: d.accountCode, amount: String(d.amount ?? ''),
  })));
  const [error, setError] = React.useState('');
  const nextKey = React.useRef(1000);

  const inv = choices.find((x) => String(x.id) === String(invoiceId));
  const invTotal = Number(inv?.total || 0);
  const dedTotal = deductions.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const netReceived = Math.round((invTotal - dedTotal) * 100) / 100;

  const changeMethod = (m) => {
    setMethod(m);
    if (m !== 'cash') setBankCode(bankAccounts.find((a) => String(a.code) === '1120')?.code || bankAccounts[0]?.code || '');
  };

  const addDeduction = () => {
    nextKey.current += 1;
    setDeductions((list) => [...list, { key: nextKey.current, accountCode: '', amount: '' }]);
  };
  const updateDeduction = (key, patch) => {
    setDeductions((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };
  const removeDeduction = (key) => {
    setDeductions((list) => list.filter((d) => d.key !== key));
  };

  const handleSave = () => {
    if (!inv) return setError('กรุณาเลือกใบแจ้งหนี้ที่ยังไม่ชำระ');
    if (!rcdate) return setError('กรุณาระบุวันที่');
    const account = cashBankAccounts.find((a) => String(a.code) === String(depositCode));
    if (!account) return setError(method === 'cash' ? 'ไม่พบบัญชีเงินสดในผังบัญชี (1110)' : 'กรุณาเลือกบัญชีเงินฝากธนาคาร');
    const cleanDeductions = [];
    for (const d of deductions) {
      const amount = Number(d.amount);
      if (!d.amount || !Number.isFinite(amount) || amount <= 0) return setError('กรุณาระบุจำนวนเงินของรายการหัก (มากกว่า 0)');
      const expense = expenseAccounts.find((a) => String(a.code) === String(d.accountCode));
      if (!expense) return setError('กรุณาเลือกบัญชีค่าใช้จ่ายของรายการหัก');
      cleanDeductions.push({ accountCode: expense.code, accountName: expense.nameTh || expense.nameEn || '', amount });
    }
    if (netReceived < 0) return setError('ยอดรายการหักมากกว่ายอดใบแจ้งหนี้');
    setError('');
    onSave(inv, {
      rcdate,
      method,
      note,
      total: invTotal,
      deductions: cleanDeductions,
      receivedAmount: netReceived,
      accountCode: account.code,
      accountName: account.nameTh || account.name || '',
    });
  };

  const fmt = (n) => (formatCurrency ? formatCurrency(n) : money(n));
  const row = (label, value) => (
    <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{label}</span><span>{value}</span></div>
  );

  return (
    <div className="page doc-theme" style={themeStyle(theme)}>
      <div className="page-header">
        <div className="page-title">
          {editing ? `Edit Receipt ${editing.no}` : presetInvoice ? `Create Receipt from ${presetInvoice.no}` : 'Create Receipt'}
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            <ArrowLeft size={18} /> Back
          </button>
          <button className="btn btn-success" onClick={handleSave} disabled={choices.length === 0}>
            <Save size={18} /> {editing ? 'Save Changes' : 'Save Receipt'}
          </button>
        </div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card">
        {!editing && unpaid.length === 0 && (
          <div className="text-muted">ไม่มีใบแจ้งหนี้ที่ยังไม่ชำระ (No unpaid invoices)</div>
        )}
        <div className="row-2">
          <div className="col">
            <label>Invoice</label>
            <select value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} disabled={!!editing}>
              <option value="">-- Select Invoice --</option>
              {choices.map((x) => (
                <option key={x.id} value={x.id}>{x.no} — {x.customerName || '-'}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Receipt date</label>
            <input type="date" value={rcdate} onChange={(e) => setRcdate(e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Payment method</label>
            <select value={method} onChange={(e) => changeMethod(e.target.value)}>
              {Object.entries(RC_METHOD_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="col">
            <label>Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Deposit to account {method === 'cash' ? '(cash)' : '(bank)'}</label>
            {method === 'cash' ? (
              <select value={depositCode} disabled>
                {cashAccounts.length === 0 && <option value="">-- No cash account (1110) in chart --</option>}
                {cashAccounts.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.nameTh || a.nameEn}</option>
                ))}
              </select>
            ) : (
              <select value={depositCode} onChange={(e) => setBankCode(e.target.value)}>
                {bankAccounts.length === 0 && <option value="">-- No bank account in chart --</option>}
                {bankAccounts.map((a) => (
                  <option key={a.code} value={a.code}>{a.code} — {a.nameTh || a.nameEn}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="table-section" style={{ marginTop: '1.5rem' }}>
          <div className="table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Deductions (bank fee / other expenses)</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={addDeduction} disabled={!inv}>
              <Plus size={16} /> Add deduction
            </button>
          </div>
          {deductions.length === 0 ? (
            <div className="text-muted" style={{ padding: '0.5rem 0' }}>ไม่มีรายการหัก (No deductions)</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Expense account</th>
                  <th className="text-end" style={{ width: '20%' }}>Amount</th>
                  <th className="text-center" style={{ width: '8%' }}></th>
                </tr>
              </thead>
              <tbody>
                {deductions.map((d) => (
                  <tr key={d.key}>
                    <td>
                      <select value={d.accountCode} onChange={(e) => updateDeduction(d.key, { accountCode: e.target.value })}>
                        <option value="">-- Select expense account --</option>
                        {expenseAccounts.map((a) => (
                          <option key={a.code} value={a.code}>{a.code} — {a.nameTh || a.nameEn}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="text-end"
                        value={d.amount}
                        onChange={(e) => updateDeduction(d.key, { amount: e.target.value })}
                      />
                    </td>
                    <td className="text-center">
                      <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeDeduction(d.key)} title="Remove">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {inv && (
          <>
            <div className="meta-line" style={{ marginTop: '1rem' }}>
              <div>Customer: {inv.customerName || '-'}</div>
            </div>

            <div className="table-section" style={{ marginTop: '1.5rem' }}>
              <div className="table-header">
                <span>Items</span>
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '5%' }}>#</th>
                    <th>Product</th>
                    <th className="text-end" style={{ width: '10%' }}>Qty</th>
                    <th style={{ width: '10%' }}>Unit</th>
                    <th className="text-end" style={{ width: '15%' }}>Unit Price</th>
                    <th className="text-end" style={{ width: '15%' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(inv.items || []).map((it, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{it.productCode ? `${it.productCode} - ` : ''}{it.productName || it.description || '-'}</td>
                      <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                      <td>{it.unit || '—'}</td>
                      <td className="text-end">{fmt(it.unitPrice)}</td>
                      <td className="text-end">{fmt(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '1.5rem', marginLeft: 'auto', maxWidth: 360 }}>
              {row('Subtotal', fmt(inv.subtotal))}
              {row('Discount', `-${fmt(inv.discountAmount)}`)}
              {row('VAT', fmt(inv.vat))}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em' }}><span>Total</span><span>{fmt(inv.total)}</span></div>
              {deductions.length > 0 && row('Less: deductions', `-${fmt(dedTotal)}`)}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em', color: '#15803d' }}><span>Amount received</span><span>{fmt(netReceived)}</span></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function ReceiptPrint({ rc, company, formatDateTH, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'receipt');
  const vatRate = company.vatRate || '7.00';
  const vat = Number(rc.vat || 0);
  const total = Number(rc.total || 0);

  const rows = [
    ['รวมเป็นเงิน', money(rc.subtotal)],
    ...(Number(rc.discountAmount || 0) ? [['ส่วนลด', money(rc.discountAmount)]] : []),
    ...(rc.useVat !== false ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    ['จำนวนเงินที่ได้รับชำระ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', rc.no],
    ['วันที่', rc.rcdate ? formatDateTH(rc.rcdate) : ''],
    ['อ้างอิงใบแจ้งหนี้', rc.invoiceNo],
    ['วิธีชำระเงิน', RC_METHOD_LABELS[rc.method] || rc.method],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} />
      </div>
      <DocCopies accent={accent}>
        <DocHeader
          company={company}
          customer={{ name: rc.customerName, address: rc.customerAddress, taxId: rc.customerTaxId }}
          title="ใบเสร็จรับเงิน"
          titleEn="Receipt"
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
            {(rc.items || []).map((it, i) => (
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
            {rc.note && <div className="mt-2 text-muted">หมายเหตุ: {rc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>

        <SignatureFooter
          leftName={rc.customerName}
          leftRole="ผู้จ่ายเงิน"
          rightName={company.name_th}
          rightRole="ผู้รับเงิน"
        />
      </DocCopies>
    </>
  );
}
