import React, { useMemo, useState } from 'react';
import { buildSalesJournalLines } from '../data/chartOfAccounts';
import { readReferenceImage } from '../utils/referenceImage';

const todayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const overlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
};

// Default lines come from the sales posting rule:
//   Dr Accounts receivable (total), Dr Sales discount (if any),
//   Cr Sales revenue (before VAT), Cr Output VAT (if the invoice has VAT).
// The user can change accounts and amounts before posting.
// buildLines(doc, accounts) gives the default lines; defaults to the sales rule (used for invoices).
// Receipts pass buildReceiptJournalLines, plus their own subtitle and default description.
export default function PostJVModal({
  invoice, accounts, onConfirm, onCancel,
  buildLines = buildSalesJournalLines, subtitle, defaultDescription,
  allowReference = false, referenceLabel = 'รูปอ้างอิง (Reference image)',
}) {
  // Optional reference image (e.g. supplier invoice), saved with the journal entry.
  const [reference, setReference] = useState(null);
  const [refError, setRefError] = useState('');
  const pickReference = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setRefError('');
      setReference(await readReferenceImage(file));
    } catch (err) {
      setRefError(err.message);
    }
  };

  const postable = useMemo(
    () => accounts.filter((a) => a.postable !== false && !a.header),
    [accounts],
  );

  const [date, setDate] = useState(invoice.invdate || invoice.rcdate || todayIso());
  const [description, setDescription] = useState(
    defaultDescription ?? `ขายให้ ${invoice.customerName || ''}`.trim(),
  );
  const defaults = useMemo(() => {
    const blank = [{ code: '', debit: '', credit: '' }, { code: '', debit: '', credit: '' }];
    try {
      const built = buildLines({ ...invoice, discount: invoice.discountAmount }, accounts);
      const amt = (n) => (n ? Number(n).toFixed(2) : '');
      return {
        lines: built.map((l) => ({ code: l.code, debit: amt(l.debit), credit: amt(l.credit) })),
        error: '',
      };
    } catch (err) {
      return { lines: blank, error: err.message };
    }
  }, [invoice, accounts, buildLines]);
  const [error, setError] = useState(defaults.error);
  const [lines, setLines] = useState(defaults.lines);

  const updateLine = (i, field, value) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)));
  // Normalize an amount to 2 decimals when the user leaves the field.
  const fixAmount = (i, field) =>
    setLines((prev) => prev.map((l, idx) => {
      if (idx !== i || !l[field]) return l;
      return { ...l, [field]: (Math.round(Number(l[field]) * 100) / 100).toFixed(2) };
    }));
  const removeLine = (i) => setLines((prev) => prev.filter((_, idx) => idx !== i));
  const addLine = () => setLines((prev) => [...prev, { code: '', debit: '', credit: '' }]);

  const totalDr = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCr = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const balanced = totalDr > 0 && Math.abs(totalDr - totalCr) < 0.005;

  const confirm = () => {
    setError('');
    if (!date) return setError('กรุณาระบุวันที่');
    if (!description.trim()) return setError('กรุณาระบุคำอธิบายรายการ');
    // Lines with no amount are ignored (e.g. an empty VAT line in a default entry).
    const used = lines.filter((l) => Number(l.debit) || Number(l.credit));
    if (used.length < 2) return setError('ต้องมีอย่างน้อย 2 บรรทัด');
    for (const l of used) {
      if (!l.code) return setError('กรุณาเลือกบัญชีทุกบรรทัด');
      const dr = Number(l.debit || 0);
      const cr = Number(l.credit || 0);
      if (dr < 0 || cr < 0) return setError('จำนวนเงินต้องไม่ติดลบ');
      if ((dr > 0) === (cr > 0)) return setError('แต่ละบรรทัดต้องมีเดบิตหรือเครดิตอย่างใดอย่างหนึ่ง');
    }
    if (!balanced) return setError(`ยอดเดบิตและเครดิตไม่เท่ากัน (Dr ${totalDr.toFixed(2)} / Cr ${totalCr.toFixed(2)})`);
    onConfirm({
      date,
      description: description.trim(),
      ...(allowReference && reference ? { reference } : {}),
      lines: used.map((l) => {
        const acc = postable.find((a) => String(a.code) === String(l.code));
        return {
          code: String(l.code),
          name: acc ? acc.nameTh || '' : '',
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
        };
      }),
    });
  };

  return (
    <div style={overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="card" style={{ width: 'min(880px, 100%)', maxHeight: '90vh', overflowY: 'auto', display: 'grid', gap: 12 }}>
        <div className="card-header">
          <span className="card-title">Post to Virtual Journal — {invoice.no}</span>
          <span className="text-muted" style={{ fontSize: 13 }}>{subtitle || 'รายการขายจากใบแจ้งหนี้ · จะถูกบันทึกเป็น VJ รอการโพสต์'}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 12 }}>
          <div>
            <label>วันที่ (Date)</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>คำอธิบาย (Description)</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: '100%' }} />
          </div>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th style={{ width: '50%' }}>บัญชี (Account)</th>
              <th className="text-end">เดบิต (Dr)</th>
              <th className="text-end">เครดิต (Cr)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td>
                  <select value={l.code} onChange={(e) => updateLine(i, 'code', e.target.value)} style={{ width: '100%' }}>
                    <option value="">— เลือกบัญชี —</option>
                    {postable.map((a) => (
                      <option key={a.code} value={a.code}>{a.code} · {a.nameTh}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input type="number" min="0" step="0.01" className="text-end" style={{ width: '100%' }}
                    value={l.debit} onChange={(e) => updateLine(i, 'debit', e.target.value)}
                    onBlur={() => fixAmount(i, 'debit')} />
                </td>
                <td>
                  <input type="number" min="0" step="0.01" className="text-end" style={{ width: '100%' }}
                    value={l.credit} onChange={(e) => updateLine(i, 'credit', e.target.value)}
                    onBlur={() => fixAmount(i, 'credit')} />
                </td>
                <td className="text-center">
                  <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }}
                    onClick={() => removeLine(i)} disabled={lines.length <= 2} title="Remove line">×</button>
                </td>
              </tr>
            ))}
            <tr style={{ fontWeight: 600 }}>
              <td className="text-end">รวม (Total)</td>
              <td className="text-end">{totalDr.toFixed(2)}</td>
              <td className="text-end">{totalCr.toFixed(2)}</td>
              <td className="text-center">
                <span className={`badge ${balanced ? 'badge-confirmed' : 'badge-cancelled'}`}>
                  {balanced ? 'สมดุล' : 'ไม่สมดุล'}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <div><button className="btn btn-outline btn-sm" onClick={addLine}>+ Add line</button></div>

        {allowReference && (
          <div style={{ display: 'grid', gap: 8, borderTop: '1px solid #e5e7eb', paddingTop: 12 }}>
            <label>{referenceLabel}</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="file" accept="image/*" onChange={pickReference} />
              {reference && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setReference(null)}>Remove image</button>
              )}
            </div>
            {reference && (
              <img
                src={reference.dataUrl}
                alt={reference.name}
                style={{ maxWidth: '100%', maxHeight: 320, objectFit: 'contain', border: '1px solid #e5e7eb', borderRadius: 6 }}
              />
            )}
            {refError && <div style={{ color: '#dc2626', fontSize: 13 }}>{refError}</div>}
          </div>
        )}
        {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={confirm} disabled={!balanced}>Post to JV</button>
        </div>
      </div>
    </div>
  );
}
