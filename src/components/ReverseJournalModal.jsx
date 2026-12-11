import React from 'react';
import { useI18n } from '../i18n/i18n';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const overlay = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
};

const todayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Builds the opposite entry: every Dr becomes Cr and every Cr becomes Dr.
// The original entry is not changed or deleted.
export function buildReversalEntry(je) {
  return {
    date: todayIso(),
    description: `กลับรายการ ${je.no}: ${je.description || ''}`.trim(),
    reversalOf: je.no,
    lines: je.lines.map((l) => ({
      code: l.code,
      name: l.name || '',
      debit: Number(l.credit || 0),
      credit: Number(l.debit || 0),
    })),
  };
}

// Shows the original entry with Dr/Cr swapped. Confirm posts it as a new journal entry.
export default function ReverseJournalModal({ journal, alreadyReversed, onConfirm, onCancel }) {
  const { t } = useI18n();
  const entry = buildReversalEntry(journal);
  const totalDr = entry.lines.reduce((s, l) => s + l.debit, 0);
  const totalCr = entry.lines.reduce((s, l) => s + l.credit, 0);

  return (
    <div style={overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="card" style={{ width: 'min(760px, 100%)', maxHeight: '90vh', overflowY: 'auto', display: 'grid', gap: 12 }}>
        <div className="card-header">
          <span className="card-title">{t('Reverse Entry — {no}', { no: journal.no })}</span>
          <span className="text-muted" style={{ fontSize: 13 }}>
            {t('Opposite entry (Dr ⇄ Cr). The original entry stays unchanged.')}
          </span>
        </div>

        <div><b>{t('Date')}:</b> {entry.date} &nbsp; <b>{t('Description')}:</b> {entry.description}</div>

        {alreadyReversed && (
          <div style={{ color: '#92400e', background: '#fef3c7', padding: 8, borderRadius: 6, fontSize: 13 }}>
            {t('This entry already has a reversal. Confirm only if you want a second reversal.')}
          </div>
        )}

        <table className="table">
          <thead>
            <tr>
              <th>{t('Code')}</th>
              <th>{t('Account name')}</th>
              <th className="text-end">{t('Debit (Dr)')}</th>
              <th className="text-end">{t('Credit (Cr)')}</th>
            </tr>
          </thead>
          <tbody>
            {entry.lines.map((l, i) => (
              <tr key={`${l.code}-${i}`}>
                <td>{l.code}</td>
                <td style={{ paddingLeft: l.credit > 0 ? 32 : 8 }}>{l.name}</td>
                <td className="text-end">{l.debit > 0 ? money(l.debit) : ''}</td>
                <td className="text-end">{l.credit > 0 ? money(l.credit) : ''}</td>
              </tr>
            ))}
            <tr style={{ fontWeight: 600 }}>
              <td colSpan={2} className="text-end">{t('Total')}</td>
              <td className="text-end">{money(totalDr)}</td>
              <td className="text-end">{money(totalCr)}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}>{t('Cancel')}</button>
          <button className="btn btn-primary" onClick={() => onConfirm(entry)}>{t('Confirm Reverse')}</button>
        </div>
      </div>
    </div>
  );
}
