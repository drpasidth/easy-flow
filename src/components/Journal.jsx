import React, { useState } from 'react';
import Pagination, { usePagination } from './Pagination';
import ReverseJournalModal from './ReverseJournalModal';
import { useI18n } from '../i18n/i18n';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---- Date filter helpers (entry dates are YYYY-MM-DD) ----
const pad2 = (n) => String(n).padStart(2, '0');
const lastDayOf = (y, m) => new Date(y, m, 0).getDate(); // m = 1..12
const ymd = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
export const monthKey = (y, m) => `${y}-${pad2(m)}`; // value used by <input type="month">
export const DATE_PRESETS = [
  { value: 'all', label: 'All dates' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom (month/year to month/year)' },
];

// Returns { from, to } as YYYY-MM-DD, or null for "all dates".
export function presetRange(preset, customFrom, customTo) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  if (preset === 'month') return { from: ymd(y, m, 1), to: ymd(y, m, lastDayOf(y, m)) };
  if (preset === 'quarter') {
    const qStart = Math.floor((m - 1) / 3) * 3 + 1;
    const qEnd = qStart + 2;
    return { from: ymd(y, qStart, 1), to: ymd(y, qEnd, lastDayOf(y, qEnd)) };
  }
  if (preset === 'year') return { from: ymd(y, 1, 1), to: ymd(y, 12, 31) };
  if (preset === 'custom' && customFrom && customTo) {
    const [fy, fm] = customFrom.split('-').map(Number);
    const [ty, tm] = customTo.split('-').map(Number);
    let from = ymd(fy, fm, 1);
    let to = ymd(ty, tm, lastDayOf(ty, tm));
    if (from > to) [from, to] = [to, from]; // allow the user to pick the months in either order
    return { from, to };
  }
  return null;
}

// Shared list for Journals (posted entries) and Virtual Journals (staged entries).
// When onPost is given, each entry shows a Post button that moves it to Journals.
// Optional multi-select (used by Virtual Journals): selectedIds, onToggleSelect(je), onToggleSelectAll(list), onPostSelected().
// Only balanced entries can be selected.
export default function JournalList({ journals: allJournals, formatDateTH, title = 'Journals', emptyText, onPost, onDelete, toolbar, notice, selectedIds, onToggleSelect, onToggleSelectAll, onPostSelected, showDateFilter = false, onReverseConfirm, accounts, onUpdate }) {
  const { t } = useI18n();
  // Editing a virtual journal entry: change description, account (per line), Dr and Cr.
  const [editId, setEditId] = useState(null);
  const [editDesc, setEditDesc] = useState('');
  const [editLines, setEditLines] = useState([]);
  const [editError, setEditError] = useState('');
  const editablePostable = (accounts || []).filter((a) => a.postable !== false && !a.header);
  const startEdit = (je) => {
    setEditId(je.id);
    setEditDesc(je.description || '');
    setEditLines(je.lines.map((l) => ({ code: String(l.code), name: l.name, debit: Number(l.debit || 0), credit: Number(l.credit || 0) })));
    setEditError('');
  };
  const cancelEdit = () => { setEditId(null); setEditError(''); };
  const changeEditLine = (i, patch) => setEditLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const saveEdit = (je) => {
    const dr = editLines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const cr = editLines.reduce((s, l) => s + Number(l.credit || 0), 0);
    if (editLines.length < 2) return setEditError(t('An entry needs at least 2 lines'));
    if (editLines.some((l) => !l.code)) return setEditError(t('Select an account for every line'));
    if (Math.abs(dr - cr) >= 0.005) return setEditError(`${t('Unbalanced entries cannot be posted')} (Dr ${money(dr)} / Cr ${money(cr)})`);
    const lines = editLines.map((l) => {
      const acc = editablePostable.find((a) => String(a.code) === String(l.code));
      return { code: String(l.code), name: acc ? acc.nameTh : l.name, debit: Number(l.debit || 0), credit: Number(l.credit || 0), description: l.description || '' };
    });
    onUpdate(je, { description: editDesc, lines });
    setEditId(null);
    setEditError('');
  };
  const now = new Date();
  // Reverse Entry: one posted entry is selected, then the modal shows its opposite and Confirm posts it as a new JV.
  const [reverseSelId, setReverseSelId] = useState(null);
  const [reverseTarget, setReverseTarget] = useState(null);
  const reversedNos = new Set(allJournals.filter((j) => j.reversalOf).map((j) => j.reversalOf));
  const selectedForReverse = reverseSelId != null ? allJournals.find((j) => j.id === reverseSelId) : null;
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState(monthKey(now.getFullYear(), now.getMonth() + 1));
  const [customTo, setCustomTo] = useState(monthKey(now.getFullYear(), now.getMonth() + 1));
  const [ruleOpen, setRuleOpen] = useState(true);
  const range = showDateFilter ? presetRange(datePreset, customFrom, customTo) : null;
  const journals = range
    ? allJournals.filter((je) => je.date >= range.from && je.date <= range.to)
    : allJournals;
  const pg = usePagination(journals);
  const [collapsed, setCollapsed] = useState({});
  const toggle = (id) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  const selectable = !!onToggleSelect;
  const isBalancedEntry = (je) => {
    const dr = je.lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const cr = je.lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    return Math.abs(dr - cr) < 0.005;
  };
  const selected = new Set(selectedIds || []);
  const selectableJournals = journals.filter(isBalancedEntry);
  const allSelected = selectableJournals.length > 0 && selectableJournals.every((je) => selected.has(je.id));
  const selectedCount = selectableJournals.filter((je) => selected.has(je.id)).length;
  const selectionBar = selectable && (
    <div className="card" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, margin: 0 }}>
        <input
          type="checkbox"
          checked={allSelected}
          disabled={selectableJournals.length === 0}
          onChange={() => onToggleSelectAll(selectableJournals)}
        />
        {t('Select all')} ({selectedCount} {t('selected')})
      </label>
      <button
        className="btn btn-primary"
        onClick={onPostSelected}
        disabled={selectedCount === 0}
        title={selectedCount === 0 ? t('Select entries to post') : t('Post all selected entries to Journals')}
      >
        {t('Post All')} ({selectedCount})
      </button>
    </div>
  );
  return (
    <div className="page je-compact">
      <style>{`
        .je-compact, .je-compact .je-card, .je-compact .je-card .card-header, .je-compact .je-card .card-title { text-align: left !important; justify-content: flex-start; }
        .je-compact .je-card { width: 100%; box-sizing: border-box; margin-left: 0 !important; margin-right: 0 !important; margin-bottom: 10px !important; padding: 10px 14px !important; }
        .je-compact .je-card .card-header { justify-content: flex-start !important; }
        .je-compact .je-card .card-header > span:first-child { flex: 0 1 auto !important; justify-content: flex-start !important; margin: 0 !important; padding: 0 !important; text-align: left !important; }
        .je-compact .je-card .card-header > span:last-child { margin-left: auto !important; margin-right: 0 !important; }
        .je-compact .je-card .card-header input[type="radio"], .je-compact .je-card .card-header input[type="checkbox"] { margin-left: 0 !important; }
        .je-compact .je-card .card-header { display: flex !important; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 6px; padding: 0 0 6px; min-height: 0; line-height: 1.3; border-bottom: 1px solid var(--border, #e5e7eb); }
        .je-compact .je-card .card-header > span:first-child { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .je-compact .je-card .card-header > span:last-child { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; white-space: nowrap; }
        .je-compact .je-card .card-header input[type="radio"], .je-compact .je-card .card-header input[type="checkbox"] { margin: 0 4px 0 0; }
        .je-compact .je-card .card-header .badge { padding: 1px 6px; }
        .je-compact .je-card table.table th,
        .je-compact .je-card table.table td { padding: 4px 8px !important; line-height: 1.35; vertical-align: middle; }
        .je-compact .je-card table.table tr:last-child td { border-top: 1px solid var(--border, #e5e7eb); }
        .je-compact .je-card .btn-sm { padding: 2px 8px; }
      `}</style>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">{t(title)}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {journals.length > 0 && (
            <>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setCollapsed({})}>
                {t('Expand all')}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setCollapsed(Object.fromEntries(journals.map((je) => [je.id, true])))}
              >
                {t('Collapse all')}
              </button>
            </>
          )}
          {onReverseConfirm && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!selectedForReverse}
              onClick={() => setReverseTarget(selectedForReverse)}
              title={selectedForReverse ? t('Reverse {no}', { no: selectedForReverse.no }) : t('Select an entry first')}
            >
              {t('Reverse Entry')}
            </button>
          )}
          {toolbar}
        </div>
      </div>
      {reverseTarget && (
        <ReverseJournalModal
          journal={reverseTarget}
          alreadyReversed={reversedNos.has(reverseTarget.no)}
          onCancel={() => setReverseTarget(null)}
          onConfirm={(entry) => {
            onReverseConfirm(entry);
            setReverseTarget(null);
            setReverseSelId(null);
          }}
        />
      )}
      {notice && (
        <div className="card" style={{ marginBottom: 12, color: '#166534', background: '#dcfce7' }}>{notice}</div>
      )}
      {showDateFilter && (
        <div className="card" style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 600 }}>📅 {t('Date')}</span>
          <select value={datePreset} onChange={(e) => setDatePreset(e.target.value)} style={{ padding: '4px 8px' }}>
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{t(p.label)}</option>
            ))}
          </select>
          {datePreset === 'custom' && (
            <>
              <input type="month" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ padding: '4px 8px' }} aria-label={t('From month')} />
              <span>{t('to')}</span>
              <input type="month" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ padding: '4px 8px' }} aria-label={t('To month')} />
            </>
          )}
          <span className="text-muted" style={{ marginLeft: 'auto' }}>
            {t('Showing {shown} of {total} entries', { shown: journals.length, total: allJournals.length })}
          </span>
        </div>
      )}
      <div className="card" style={{ marginBottom: 12, fontSize: 13, lineHeight: 1.7 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: ruleOpen ? 4 : 0 }}>
          <span style={{ fontWeight: 600 }}>📘 {t('The core rule (DEAL / CLASS)')}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setRuleOpen((v) => !v)} aria-expanded={ruleOpen}>
            {ruleOpen ? t('Hide') : t('Show')}
          </button>
        </div>
        {ruleOpen && (<>
        <div>{t('🏦 Assets & Expenses → ⬆️ Debit (Dr) · ⬇️ Credit (Cr)')}</div>
        <div>{t('🧾 Liabilities, Equity & Revenue → ⬆️ Credit (Cr) · ⬇️ Debit (Dr)')}</div>
        <div>{t('⚖️ Every entry: total Dr = total Cr')}</div>
        <div style={{ fontWeight: 600, marginTop: 8, marginBottom: 2 }}>{t('🧾 Sales Tax & Purchase Tax (VAT)')}</div>
        <div>{t('🛒 Purchase tax (VAT Input, 1133) → Dr when you buy · it is a tax you can claim back')}</div>
        <div>{t('💰 Sales tax (VAT Output, 2120) → Cr when you sell · it is tax you must pay to the Revenue Dept')}</div>
        <div>{t('📤 Pay the tax: Dr 2120 Sales tax, Cr Bank')}</div>
        </>)}
      </div>
      {journals.length === 0 && (
        <div className="card text-center text-muted">
          {emptyText || t('No journal entries yet')}
        </div>
      )}
      {selectionBar}
      {pg.pageItems.map((je) => {
        const dr = je.lines.reduce((s, l) => s + Number(l.debit || 0), 0);
        const cr = je.lines.reduce((s, l) => s + Number(l.credit || 0), 0);
        const balanced = Math.abs(dr - cr) < 0.005;
        return (
          <div key={je.id} className="card je-card">
            <div className="card-header">
              <span className="card-title" style={{ display: 'flex', alignItems: 'center' }}>
                {onReverseConfirm && (
                  <input
                    type="radio"
                    name="reverse-select"
                    style={{ marginRight: 8 }}
                    checked={reverseSelId === je.id}
                    onChange={() => setReverseSelId(je.id)}
                    aria-label={`Select ${je.no} to reverse`}
                    title={t('Select to reverse')}
                  />
                )}
                {selectable && (
                  <input
                    type="checkbox"
                    style={{ marginRight: 8 }}
                    checked={selected.has(je.id)}
                    disabled={!balanced}
                    onChange={() => onToggleSelect(je)}
                    title={balanced ? t('Select to post') : t('Unbalanced entries cannot be posted')}
                    aria-label={`Select ${je.no}`}
                  />
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginRight: 8, padding: '0 6px' }}
                  onClick={() => toggle(je.id)}
                  aria-expanded={!collapsed[je.id]}
                  title={collapsed[je.id] ? t('Expand') : t('Hide')}
                >
                  {collapsed[je.id] ? '▸' : '▾'}
                </button>
                {je.no} · {je.description}
                {collapsed[je.id] && (
                  <>
                    <span className="text-muted" style={{ marginLeft: 12 }}>{formatDateTH(je.date)}</span>
                    <span style={{ marginLeft: 12, fontWeight: 600 }}>{money(dr)}</span>
                  </>
                )}
              </span>
              <span className="text-muted">
                {!collapsed[je.id] && (
                  <>
                    {formatDateTH(je.date)} · {t('Ref')} {je.ref}
                    {' '}
                    <span className={`badge ${balanced ? 'badge-confirmed' : 'badge-cancelled'}`}>
                      {balanced ? t('Balanced') : t('Unbalanced')}
                    </span>
                  </>
                )}
                {onUpdate && je.posted === false && editId !== je.id && (
                  <button className="btn btn-sm" style={{ marginLeft: 12 }} onClick={() => startEdit(je)} title={t('Edit this entry')}>
                    {t('Edit')}
                  </button>
                )}
                {editId === je.id && (
                  <>
                    <button className="btn btn-primary btn-sm" style={{ marginLeft: 12 }} onClick={() => saveEdit(je)}>{t('Save')}</button>
                    <button className="btn btn-sm" style={{ marginLeft: 8 }} onClick={cancelEdit}>{t('Cancel')}</button>
                  </>
                )}
                {onPost && editId !== je.id && (
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ marginLeft: 12 }}
                    onClick={() => onPost(je)}
                    disabled={!balanced}
                    title={balanced ? t('Post') : t('Unbalanced entries cannot be posted')}
                  >
                    {t('Post')}
                  </button>
                )}
                {onDelete && (
                  <button
                    className="btn btn-sm"
                    style={{ marginLeft: 8, color: '#b91c1c' }}
                    onClick={() => onDelete(je)}
                    title={t('Delete this virtual journal entry')}
                  >
                    {t('Delete')}
                  </button>
                )}
              </span>
            </div>
            {!collapsed[je.id] && editId === je.id && (
            <div>
              <div style={{ marginBottom: 8 }}>
                <input type="text" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder={t('Description')} style={{ width: '100%', padding: '6px 8px', boxSizing: 'border-box' }} />
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('Account')}</th>
                    <th className="text-end">{t('Debit (Dr)')}</th>
                    <th className="text-end">{t('Credit (Cr)')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {editLines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <select value={l.code} onChange={(e) => changeEditLine(i, { code: e.target.value })} style={{ width: '100%', padding: '4px' }}>
                          <option value="">— {t('Select account')} —</option>
                          {editablePostable.map((a) => (
                            <option key={a.code} value={a.code}>{a.code} · {a.nameTh}</option>
                          ))}
                        </select>
                      </td>
                      <td><input type="number" min="0" step="0.01" value={l.debit} onChange={(e) => changeEditLine(i, { debit: e.target.value })} style={{ width: 120, padding: '4px', textAlign: 'right' }} /></td>
                      <td><input type="number" min="0" step="0.01" value={l.credit} onChange={(e) => changeEditLine(i, { credit: e.target.value })} style={{ width: 120, padding: '4px', textAlign: 'right' }} /></td>
                      <td><button type="button" className="btn btn-sm" onClick={() => setEditLines((ls) => ls.filter((_, idx) => idx !== i))} title={t('Remove line')} style={{ color: '#b91c1c' }}>✕</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditLines((ls) => [...ls, { code: '', name: '', debit: 0, credit: 0 }])}>+ {t('Add line')}</button>
                {editError && <span style={{ color: '#b91c1c', fontSize: 13 }}>{editError}</span>}
              </div>
            </div>
            )}
            {!collapsed[je.id] && editId !== je.id && (
            <table className="table" style={{ marginTop: 0 }}>
              <thead>
                <tr>
                  <th>{t('Code')}</th>
                  <th>{t('Account name')}</th>
                  <th className="text-end">{t('Debit (Dr)')}</th>
                  <th className="text-end">{t('Credit (Cr)')}</th>
                </tr>
              </thead>
              <tbody>
                {je.lines.map((l, i) => (
                  <tr key={`${l.code}-${i}`}>
                    <td>{l.code}</td>
                    <td style={{ paddingLeft: l.credit > 0 ? 32 : 8 }}>{l.name}</td>
                    <td className="text-end">{l.debit > 0 ? money(l.debit) : ''}</td>
                    <td className="text-end">{l.credit > 0 ? money(l.credit) : ''}</td>
                  </tr>
                ))}
                <tr style={{ fontWeight: 600 }}>
                  <td colSpan={2} className="text-end">{t('Total')}</td>
                  <td className="text-end">{money(dr)}</td>
                  <td className="text-end">{money(cr)}</td>
                </tr>
              </tbody>
            </table>
            )}
          </div>
        );
      })}
      <Pagination pg={pg} />
    </div>
  );
}
