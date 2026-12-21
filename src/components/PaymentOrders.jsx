import React, { useState } from 'react';
import { ArrowLeft, Plus, Printer, Edit, Trash2, Save } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import { getDocThemeColor, themeStyle } from '../utils/docTheme';
import { DocHeader } from './PrintDocuments';
import { WhtCertificatePrint } from './WhtRecords';
import { WHT_INCOME_TYPES, incomeTypeOf, whtAmountOf, isPaymentOrderRecord } from '../utils/wht';
import { bankAccountOptions, buildPaymentOrderLines } from '../utils/bankPosting';
import './PrintDocuments.css';

// Payment Orders (ใบสั่งจ่าย): payment to a supplier, optional withholding tax (หัก ณ ที่จ่าย) per line.
// Orders with WHT can also print the 50 ทวิ certificate; the WHT lines are stored in Tax > หัก ณ ที่จ่าย.
// kind="payment" (ใบสั่งจ่าย): create, edit, delete and print the payment order.
// kind="receipt" (ใบรับเงิน): the payee's receipt acknowledgement for the same orders; print only.

const PAYMENT_METHODS = { cash: 'เงินสด', transfer: 'โอนเงิน', cheque: 'เช็ค' };
const CASH_ON_HAND = { code: '1110', bankName: '', accountNo: '' };
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => Number(v) || 0;
const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nextPYNo = (orders) => {
  const max = Math.max(0, ...orders.map((o) => parseInt(String(o.no || '').replace(/\D/g, ''), 10) || 0));
  return `PY-${String(max + 1).padStart(4, '0')}`;
};
const newItem = () => ({
  key: Math.random().toString(36).slice(2),
  description: '', amount: '', whtEnabled: false, incomeType: '2', whtRate: 3,
});

// Lines copied from a purchase order (ใบสั่งซื้อ). Lines add up to the PO total so the payment matches it.
// Exclusive VAT is added as its own line (not subject to WHT); inclusive VAT is already inside the item lines.
export function paymentItemsFromPO(po) {
  const lines = (po.items || []).map((it) => ({
    ...newItem(),
    description: it.description || '',
    amount: String(r2(it.amount ?? num(it.qty) * num(it.unitCost))),
  }));
  if (po.useVat !== false && po.vatType !== 'inclusive' && num(po.vat) > 0) {
    lines.push({ ...newItem(), description: 'ภาษีมูลค่าเพิ่ม', amount: String(r2(po.vat)) });
  }
  return lines;
}

// Totals for the order: gross amount, WHT total and net amount paid.
export function calcPaymentTotals(items) {
  const gross = r2(items.reduce((s, i) => s + num(i.amount), 0));
  const wht = r2(items.reduce((s, i) => s + (i.whtEnabled ? whtAmountOf(i.amount, i.whtRate) : 0), 0));
  return { gross, wht, net: r2(gross - wht) };
}

export default function PaymentOrders({
  kind = 'payment', orders = [], whtRecords = [], vendors = [], purchaseOrders = [], accounts = [], company = {}, formatDateTH,
  onSave, onDelete, canCreate = true, canEdit = true, canDelete = true,
}) {
  const isReceipt = kind === 'receipt';
  const [editing, setEditing] = useState(null); // null = list, {} = new, order = edit
  const [printing, setPrinting] = useState(null); // { order, mode: 'payment' | 'receipt' | 'wht' }

  if (editing) {
    return (
      <PaymentOrderForm
        order={editing.id ? editing : null}
        nextNo={nextPYNo(orders)}
        vendors={vendors}
        purchaseOrders={purchaseOrders}
        bankOptions={bankAccountOptions(accounts)}
        accounts={accounts}
        onCancel={() => setEditing(null)}
        onSave={(rec) => { onSave(rec); setEditing(null); }}
        company={company}
      />
    );
  }

  if (printing) {
    if (printing.mode === 'wht') {
      const recs = whtRecords.filter((r) => isPaymentOrderRecord(r, printing.order.id));
      return <WhtCertificatePrint records={recs} company={company} formatDateTH={formatDateTH} onBack={() => setPrinting(null)} />;
    }
    return (
      <PaymentOrderPrint
        order={printing.order}
        mode={printing.mode}
        company={company}
        formatDateTH={formatDateTH}
        hasWht={!isReceipt && whtRecords.some((r) => isPaymentOrderRecord(r, printing.order.id))}
        onWhtPrint={() => setPrinting({ ...printing, mode: 'wht' })}
        onBack={() => setPrinting(null)}
      />
    );
  }

  const dateText = (d) => (d && formatDateTH ? formatDateTH(d) : d || '—');

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">{isReceipt ? 'ใบรับเงิน (Receipt Acknowledgement)' : 'ใบสั่งจ่าย (Payment Order)'}</div>
        {!isReceipt && canCreate && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={16} /> สร้างใบสั่งจ่าย</button>}
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>เลขที่</th>
              <th>วันที่</th>
              <th>ผู้รับเงิน</th>
              <th>วิธีจ่าย</th>
              <th className="text-end">ยอดก่อนหัก</th>
              <th className="text-end">หัก ณ ที่จ่าย</th>
              <th className="text-end">ยอดจ่ายสุทธิ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && (
              <tr><td colSpan={8} className="text-center text-muted">ยังไม่มีใบสั่งจ่าย</td></tr>
            )}
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{o.no}</td>
                <td>{dateText(o.date)}</td>
                <td>{o.vendorName}</td>
                <td>{PAYMENT_METHODS[o.method] || '—'}</td>
                <td className="text-end">{money(o.gross)}</td>
                <td className="text-end">{num(o.wht) > 0 ? money(o.wht) : '—'}</td>
                <td className="text-end">{money(o.net)}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn btn-outline btn-sm" title={isReceipt ? 'พิมพ์ใบรับเงิน' : 'พิมพ์ใบสั่งจ่าย'} onClick={() => setPrinting({ order: o, mode: isReceipt ? 'receipt' : 'payment' })}><Printer size={14} /></button>{' '}
                  {!isReceipt && canEdit && <button className="btn btn-outline btn-sm" title="แก้ไข" onClick={() => setEditing(o)}><Edit size={14} /></button>}{' '}
                  {!isReceipt && canDelete && (
                    <button
                      className="btn btn-outline btn-sm"
                      title="ลบ"
                      style={{ color: '#dc2626' }}
                      onClick={() => { if (window.confirm(`ลบใบสั่งจ่าย ${o.no} ใช่หรือไม่?`)) onDelete(o.id); }}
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

function PaymentOrderForm({ order, nextNo, vendors, purchaseOrders = [], bankOptions, accounts, onSave, onCancel, company }) {
  const [form, setForm] = useState(() => (order
    ? { ...order, items: order.items.map((i) => ({ ...i, key: i.key || Math.random().toString(36).slice(2), amount: String(i.amount ?? '') })) }
    : { id: null, no: nextNo, date: todayISO(), vendorId: '', method: 'transfer', reference: '', note: '', bankCode: '', refPoId: '', refPoNo: '', items: [newItem()] }));
  const [error, setError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  // Picking a purchase order fills the supplier and the lines from that PO. The lines can still be edited.
  const pickPurchaseOrder = (poId) => {
    const po = purchaseOrders.find((o) => String(o.id) === String(poId));
    if (!po) return set({ refPoId: '', refPoNo: '' });
    setForm((f) => ({
      ...f,
      refPoId: po.id,
      refPoNo: po.no,
      vendorId: po.vendorId ? String(po.vendorId) : f.vendorId,
      items: paymentItemsFromPO(po),
    }));
  };
  const setItem = (key, patch) => setForm((f) => ({ ...f, items: f.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));
  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, newItem()] }));
  const removeItem = (key) => setForm((f) => ({ ...f, items: f.items.length > 1 ? f.items.filter((i) => i.key !== key) : f.items }));

  const itemsForCalc = form.items.map((i) => ({ ...i, amount: num(i.amount) }));
  const totals = calcPaymentTotals(itemsForCalc);
  const vendor = vendors.find((v) => String(v.id) === String(form.vendorId));

  const save = () => {
    if (!vendor) return setError('กรุณาเลือกผู้รับเงิน (Supplier)');
    if (!form.date) return setError('กรุณาระบุวันที่');
    const items = form.items.filter((i) => i.description.trim() || num(i.amount) > 0);
    if (items.length === 0) return setError('กรุณาเพิ่มรายการจ่ายอย่างน้อย 1 รายการ');
    if (items.some((i) => !(num(i.amount) > 0))) return setError('จำนวนเงินของทุกรายการต้องมากกว่า 0');
    for (const i of items) {
      if (i.whtEnabled && !incomeTypeOf(i.incomeType)) return setError('กรุณาเลือกประเภทเงินได้ของรายการที่หัก ณ ที่จ่าย');
      if (i.whtEnabled && !(num(i.whtRate) >= 0 && num(i.whtRate) <= 100)) return setError('อัตราหัก ณ ที่จ่ายต้องอยู่ระหว่าง 0–100');
    }
    // Cash posts to Cash on hand (1110); transfer and cheque post to the selected bank account.
    const needsBank = form.method === 'transfer' || form.method === 'cheque';
    const bank = form.method === 'cash' ? CASH_ON_HAND : needsBank ? bankOptions.find((b) => b.code === String(form.bankCode)) : null;
    if (needsBank && !bank) return setError('กรุณาเลือกบัญชีธนาคารที่จ่ายเงิน');
    setError('');
    const saved = items.map(({ key, ...rest }) => {
      const amount = num(rest.amount);
      const whtRate = num(rest.whtRate);
      const whtAmount = rest.whtEnabled ? whtAmountOf(amount, whtRate) : 0;
      return { key, description: rest.description, amount, whtEnabled: !!rest.whtEnabled, incomeType: rest.incomeType, whtRate, whtAmount };
    });
    const t = calcPaymentTotals(saved);
    const rec = {
      ...form,
      id: form.id || String(Date.now()),
      vendorId: vendor.id,
      vendorName: vendor.name,
      payeeTaxId: vendor.taxId || '',
      payeeAddress: vendor.address || '',
      items: saved,
      gross: t.gross,
      wht: t.wht,
      net: t.net,
      bankCode: bank ? bank.code : '',
      bankName: bank ? bank.bankName : '',
      bankAccountNo: bank ? bank.accountNo : '',
    };
    // A transfer is posted to Virtual Journals, so check the chart has every account it needs before saving.
    if (bank) {
      try { buildPaymentOrderLines(rec, bank.code, accounts); } catch (e) { return setError(e.message); }
    }
    onSave(rec);
  };

  return (
    <div className="page doc-theme" style={themeStyle(getDocThemeColor(company, 'purchase_order'))}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">{order ? `แก้ไขใบสั่งจ่าย ${order.no}` : 'สร้างใบสั่งจ่าย'}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}><ArrowLeft size={16} /> กลับ</button>
          <button className="btn btn-success" onClick={save}><Save size={16} /> บันทึก</button>
        </div>
      </div>
      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row-2">
          <div className="col">
            <label>เลขที่ใบสั่งจ่าย</label>
            <input value={form.no} readOnly />
          </div>
          <div className="col">
            <label>วันที่</label>
            <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ผู้รับเงิน (Supplier)</label>
            <select value={form.vendorId} onChange={(e) => set({ vendorId: e.target.value })}>
              <option value="">— เลือก Supplier —</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            {vendor && !vendor.taxId && <div className="meta-line" style={{ color: '#b45309' }}>ผู้รับเงินยังไม่มีเลขผู้เสียภาษี (จำเป็นสำหรับหนังสือรับรองหัก ณ ที่จ่าย)</div>}
          </div>
          <div className="col">
            <label>วิธีจ่าย</label>
            <select value={form.method} onChange={(e) => set({ method: e.target.value })}>
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>อ้างอิงใบสั่งซื้อ (ดึงรายการจากใบสั่งซื้อ)</label>
            <select value={form.refPoId || ''} onChange={(e) => pickPurchaseOrder(e.target.value)}>
              <option value="">— ไม่อ้างอิง —</option>
              {purchaseOrders.map((po) => <option key={po.id} value={po.id}>{po.no} — {po.vendorName || '-'}</option>)}
              {form.refPoNo && !purchaseOrders.some((po) => String(po.id) === String(form.refPoId)) && (
                <option value={form.refPoId || ''}>{form.refPoNo}</option>
              )}
            </select>
          </div>
          <div className="col" />
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>เลขที่อ้างอิง (เลขเช็ค / เลขโอน)</label>
            <input value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
          </div>
          <div className="col">
            <label>หมายเหตุ</label>
            <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
        </div>
        {(form.method === 'transfer' || form.method === 'cheque') && (
          <div className="row-2" style={{ marginTop: 12 }}>
            <div className="col">
              <label>บัญชีธนาคารที่จ่ายเงิน (จากผังบัญชี)</label>
              <select value={form.bankCode || ''} onChange={(e) => set({ bankCode: e.target.value })}>
                <option value="">— เลือกบัญชีธนาคาร —</option>
                {bankOptions.map((b) => <option key={b.code} value={b.code}>{b.code} {b.label}</option>)}
              </select>
              {bankOptions.length === 0 && <div className="meta-line" style={{ color: '#b45309' }}>ไม่พบบัญชีธนาคารในผังบัญชี (เช่น 1102 เงินฝากธนาคาร)</div>}
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>รายการจ่าย</th>
              <th className="text-end" style={{ width: '15%' }}>จำนวนเงิน</th>
              <th style={{ width: '10%' }}>หัก ณ ที่จ่าย</th>
              <th style={{ width: '24%' }}>ประเภทเงินได้</th>
              <th className="text-end" style={{ width: '8%' }}>%</th>
              <th className="text-end" style={{ width: '12%' }}>ภาษีที่หัก</th>
              <th style={{ width: '4%' }} />
            </tr>
          </thead>
          <tbody>
            {form.items.map((it) => {
              const wht = it.whtEnabled ? whtAmountOf(num(it.amount), it.whtRate) : 0;
              return (
                <tr key={it.key}>
                  <td><input value={it.description} onChange={(e) => setItem(it.key, { description: e.target.value })} /></td>
                  <td><input type="number" step="0.01" min="0" className="text-end" value={it.amount} onChange={(e) => setItem(it.key, { amount: e.target.value })} /></td>
                  <td className="text-center">
                    <input type="checkbox" checked={!!it.whtEnabled} onChange={(e) => setItem(it.key, { whtEnabled: e.target.checked })} />
                  </td>
                  <td>
                    <select
                      value={it.incomeType}
                      disabled={!it.whtEnabled}
                      title={incomeTypeOf(it.incomeType)?.label || ''}
                      onChange={(e) => setItem(it.key, { incomeType: e.target.value, whtRate: incomeTypeOf(e.target.value)?.rate ?? it.whtRate })}
                    >
                      {WHT_INCOME_TYPES.map((t) => <option key={t.code} value={t.code}>ข้อ {t.code}: {t.label}</option>)}
                    </select>
                  </td>
                  <td>
                    <input type="number" step="0.01" min="0" max="100" className="text-end" disabled={!it.whtEnabled} value={it.whtRate} onChange={(e) => setItem(it.key, { whtRate: e.target.value })} />
                  </td>
                  <td className="text-end">{it.whtEnabled ? money(wht) : '—'}</td>
                  <td className="text-center">
                    <button type="button" className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeItem(it.key)} title="ลบแถว"><Trash2 size={14} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={addItem}><Plus size={14} /> เพิ่มรายการ</button>

        <div style={{ marginTop: 16, marginLeft: 'auto', maxWidth: 360 }}>
          <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>ยอดก่อนหัก</span><span>{money(totals.gross)}</span></div>
          <div className="meta-line" style={{ display: 'flex', justifyContent: 'space-between' }}><span>หัก ณ ที่จ่าย</span><span>-{money(totals.wht)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '1.1em' }}><span>ยอดจ่ายสุทธิ</span><span>{money(totals.net)}</span></div>
        </div>
      </div>
    </div>
  );
}

// Print view: ใบสั่งจ่าย or ใบรับเงิน. WHT certificate is offered when the order has WHT lines.
function PaymentOrderPrint({ order, mode, company, formatDateTH, hasWht, onWhtPrint, onBack }) {
  const isReceipt = mode === 'receipt';
  const accent = getDocThemeColor(company, isReceipt ? 'receipt' : 'purchase_order');
  const meta = [
    ['เลขที่', order.no],
    ['วันที่', order.date ? formatDateTH(order.date) : ''],
    ['วิธีจ่าย', PAYMENT_METHODS[order.method] || ''],
    ...(order.refPoNo ? [['อ้างอิงใบสั่งซื้อ', order.refPoNo]] : []),
    ...(order.bankCode && order.method !== 'cash' ? [['บัญชีโอนเข้า', [order.bankName, order.bankAccountNo].filter(Boolean).join(' ')]] : []),
    ['อ้างอิง', order.reference],
  ];
  return (
    <div>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 16 }}>
        <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={16} /> กลับ</button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {hasWht && <button className="btn btn-outline" onClick={onWhtPrint}>พิมพ์หนังสือรับรองหัก ณ ที่จ่าย</button>}
          <button className="btn btn-success" onClick={() => window.print()}><Printer size={16} /> พิมพ์</button>
        </div>
      </div>
      <div className="print-doc" style={{ '--doc-accent': accent }}>
        <div className="document-copy">
          <DocHeader
            company={company}
            customer={{ name: order.vendorName, address: order.payeeAddress, taxId: order.payeeTaxId }}
            title={isReceipt ? 'ใบรับเงิน' : 'ใบสั่งจ่าย'}
            titleEn={isReceipt ? 'Receipt Acknowledgement' : 'Payment Order'}
            meta={meta}
            accent={accent}
          />
          <table className="doc-table">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>#</th>
                <th>รายการ</th>
                <th className="text-end" style={{ width: '18%' }}>จำนวนเงิน</th>
                <th style={{ width: '14%' }}>หัก ณ ที่จ่าย</th>
                <th className="text-end" style={{ width: '16%' }}>ภาษีที่หัก</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((it, i) => (
                <tr key={it.key || i}>
                  <td>{i + 1}</td>
                  <td style={{ whiteSpace: 'pre-line' }}>{it.description || '-'}</td>
                  <td className="text-end">{money(it.amount)}</td>
                  <td>{it.whtEnabled ? `ข้อ ${it.incomeType} (${Number(it.whtRate)}%)` : '—'}</td>
                  <td className="text-end">{it.whtEnabled ? money(it.whtAmount) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="print-totals">
            <div className="total-row"><span>รวมเป็นเงิน</span><span>{money(order.gross)}</span></div>
            <div className="total-row"><span>หัก ณ ที่จ่าย</span><span>-{money(order.wht)}</span></div>
            <div className="total-row total-bold" style={{ borderTopColor: accent }}><span>ยอดจ่ายสุทธิ</span><span>{money(order.net)}</span></div>
          </div>
          <div style={{ marginTop: 8 }}>({bahttext(Number(order.net) || 0)})</div>
          {isReceipt ? (
            <p style={{ marginTop: 16 }}>
              ข้าพเจ้าได้รับเงินจำนวนข้างต้นไว้เรียบร้อยแล้ว{Number(order.wht) > 0 ? ' และได้รับทราบว่ามีการหักภาษี ณ ที่จ่ายตามรายการข้างต้น' : ''}
            </p>
          ) : null}
          <div className="print-footer" style={{ marginTop: 40 }}>
            <div className="signature-block">
              <div className="sig-party">{isReceipt ? order.vendorName : (company.name_th || company.name_en || '')}</div>
              <div className="sig-line">{isReceipt ? 'ผู้รับเงิน' : 'ผู้จ่ายเงิน'}</div>
              <div className="sig-line">วันที่</div>
            </div>
            <div className="signature-block">
              <div className="sig-party">{isReceipt ? '' : order.vendorName}</div>
              <div className="sig-line">{isReceipt ? 'ผู้จ่ายเงิน' : 'ผู้รับเงิน'}</div>
              <div className="sig-line">วันที่</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
