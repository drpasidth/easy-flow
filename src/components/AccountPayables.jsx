import React, { useState } from 'react';
import PostJVModal from './PostJVModal';
import { buildPaymentJournalLines } from '../data/chartOfAccounts';

// Default credit term: due = bill date + 30 days, shown as a real date (YYYY-MM-DD).
const DEFAULT_CREDIT_DAYS = 30;
function dueFromBill(billDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(billDate || '')) return '—';
  const d = new Date(`${billDate}T00:00:00`);
  d.setDate(d.getDate() + DEFAULT_CREDIT_DAYS);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Account Payables (เจ้าหนี้การค้า). A bill is created automatically when a purchase JV
// (from a PO received to stock) is posted to Journals. Pay opens a JV for the payment.
export default function AccountPayables({ bills = [], accounts = [], onPostPayment, onResetPayment }) {
  const [paying, setPaying] = useState(null);
  const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const total = bills.reduce((s, b) => s + (Number(b.balance) || 0), 0);
  return (
    <div className="page">
      {paying && (
        <PostJVModal
          invoice={paying}
          accounts={accounts}
          buildLines={buildPaymentJournalLines}
          allowReference
          referenceLabel="ใบแจ้งหนี้จาก Supplier (รูปอ้างอิง)"
          subtitle="จ่ายชำระเจ้าหนี้ · จะถูกบันทึกเป็น VJ รอการโพสต์"
          defaultDescription={`จ่ายชำระ ${paying.billNo} ให้ ${paying.supplierName || ''}`.trim()}
          onCancel={() => setPaying(null)}
          onConfirm={(edited) => {
            onPostPayment?.(paying, edited);
            setPaying(null);
          }}
        />
      )}
      <div className="page-header">
        <div className="page-title">Account Payables (เจ้าหนี้การค้า)</div>
      </div>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Bill No. (JV)</th>
              <th>Bill date</th>
              <th>Due date</th>
              <th>Supplier</th>
              <th>PO No.</th>
              <th className="text-end">Amount</th>
              <th className="text-end">Balance</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-muted">No outstanding payables</td>
              </tr>
            )}
            {bills.map((b) => (
              <tr key={b.id}>
                <td>
                  {b.billNo}
                  {b.payment && (
                    <span
                      className="badge badge-confirmed"
                      style={{ marginLeft: 8 }}
                      title={`Payment JV ${b.payment.jvNo} (${b.payment.date || '-'})`}
                    >
                      Posted
                    </span>
                  )}
                </td>
                <td>{b.billDate || '—'}</td>
                <td>{b.dueDate || dueFromBill(b.billDate)}</td>
                <td>{b.supplierName || '—'}</td>
                <td>{b.poNo || '—'}</td>
                <td className="text-end">{money(b.amount)}</td>
                <td className="text-end">{money(b.balance)}</td>
                <td className="text-center">
                  {b.payment ? (
                    <button
                      className="btn btn-outline btn-sm"
                      title={`Delete payment JV ${b.payment.jvNo} and reset so this bill can be paid again`}
                      onClick={() => {
                        if (window.confirm(`Reset payment of ${b.billNo}?\nJournal entry ${b.payment.jvNo} will be DELETED.`)) {
                          onResetPayment?.(b);
                        }
                      }}
                    >
                      Reset
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => setPaying(b)}>Payment</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          {bills.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={6} className="text-end"><b>Total outstanding</b></td>
                <td className="text-end"><b>{money(total)}</b></td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
