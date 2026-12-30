import React, { useRef, useState } from 'react';
import { Plus, Upload, RotateCcw } from 'lucide-react';
import { ACCOUNT_TYPES, SALES_ROLE_LABELS, SALES_POSTING_RULES, isDebitNormal } from '../data/chartOfAccounts';
import { parseAccountsCsv, parseAccountsRows, mergeAccounts } from '../utils/coaImport';
import { COA_TEMPLATES } from '../data/coaTemplates';
import Pagination, { usePagination } from './Pagination';
import * as XLSX from 'xlsx';

const EMPTY_FORM = { code: '', nameTh: '', nameEn: '', type: 'asset', parentCode: '', salesRole: '' };
// Same rule as the importer: 4 digits ("1110") or Express format ("1110-00").
const CODE_RE = /^\d{4}(-\d{2})?$/;
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

import { useAuth } from './AuthGate';

// All posted journal lines for one account, in date order, with a running balance.
function buildLedger(acc, journals) {
  const code = String(acc.code);
  const rows = [];
  journals.forEach((je) => (je.lines || []).forEach((l) => {
    if (String(l.code) === code) rows.push({ date: je.date || '', no: je.no || '', description: je.description || '', debit: Number(l.debit || 0), credit: Number(l.credit || 0) });
  }));
  rows.sort((a, b) => (a.date + a.no).localeCompare(b.date + b.no));
  const debitNormal = isDebitNormal(acc.type);
  let bal = Number(acc.openingBalance || 0);
  return rows.map((r) => {
    bal += debitNormal ? r.debit - r.credit : r.credit - r.debit;
    return { ...r, balance: bal };
  });
}

function exportLedgerExcel(acc, rows) {
  const opening = Number(acc.openingBalance || 0);
  const aoa = [
    [`ผังบัญชี ${acc.code} ${acc.nameTh} / ${acc.nameEn || ''}`],
    ['วันที่', 'เลขที่', 'คำอธิบาย', 'เดบิต (Dr)', 'เครดิต (Cr)', 'ยอดคงเหลือ'],
    ['', '', 'ยอดยกมา (Opening balance)', '', '', opening],
    ...rows.map((r) => [r.date, r.no, r.description, r.debit || '', r.credit || '', r.balance]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, String(acc.code));
  XLSX.writeFile(wb, `ledger-${acc.code}.xlsx`);
}

function AccountLedgerModal({ acc, journals, balance, onClose }) {
  const rows = buildLedger(acc, journals);
  const opening = Number(acc.openingBalance || 0);
  const totalDr = rows.reduce((s, r) => s + r.debit, 0);
  const totalCr = rows.reduce((s, r) => s + r.credit, 0);
  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card" style={{ width: 'min(900px, 100%)', maxHeight: '90vh', overflowY: 'auto', display: 'grid', gap: 12 }}>
        <div className="card-header">
          <span className="card-title">{acc.code} {acc.nameTh} {acc.nameEn ? `/ ${acc.nameEn}` : ''}</span>
          <span className="text-muted" style={{ fontSize: 13 }}>รายการทั้งหมด ({rows.length})</span>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>วันที่</th>
              <th>เลขที่</th>
              <th>คำอธิบาย</th>
              <th className="text-end">เดบิต (Dr)</th>
              <th className="text-end">เครดิต (Cr)</th>
              <th className="text-end">ยอดคงเหลือ</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ fontWeight: 600, background: '#f8fafc' }}>
              <td colSpan={5}>ยอดยกมา (Opening balance)</td>
              <td className="text-end">{money(opening)}</td>
            </tr>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="text-center text-muted">ยังไม่มีรายการลงบัญชี</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={`${r.no}-${i}`}>
                <td>{r.date}</td>
                <td>{r.no}</td>
                <td>{r.description}</td>
                <td className="text-end">{r.debit ? money(r.debit) : ''}</td>
                <td className="text-end">{r.credit ? money(r.credit) : ''}</td>
                <td className="text-end">{money(r.balance)}</td>
              </tr>
            ))}
            {rows.length > 0 && (
              <tr style={{ fontWeight: 600 }}>
                <td colSpan={3} className="text-end">รวม (Total)</td>
                <td className="text-end">{money(totalDr)}</td>
                <td className="text-end">{money(totalCr)}</td>
                <td className="text-end">{money(balance)}</td>
              </tr>
            )}
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-outline" onClick={() => exportLedgerExcel(acc, rows)}>Export Excel</button>
          <button className="btn btn-primary" onClick={onClose}>ปิด (Close)</button>
        </div>
      </div>
    </div>
  );
}

export default function ChartOfAccounts({ accounts, journals = [], onAdd, onReplaceAll, onLoadTemplate, onUpdate, onDelete }) {
  const { can, user } = useAuth();
  const isSuperuser = user?.role === 'superuser';
  const isAdmin = isSuperuser || user?.role === 'admin';
  const [ledgerAcc, setLedgerAcc] = useState(null);
  const [templateKey, setTemplateKey] = useState(COA_TEMPLATES[0].key);
  const canCreate = can('accounts', 'create');
  const canEdit = can('accounts', 'edit');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [importErrors, setImportErrors] = useState([]);
  const [editing, setEditing] = useState(null); // { code, nameTh, nameEn, parentCode, target }
  const fileRef = useRef(null);

  // Net journal activity per account code: debit minus credit.
  const activity = new Map();
  journals.forEach((je) => (je.lines || []).forEach((l) => {
    const code = String(l.code);
    activity.set(code, (activity.get(code) || 0) + Number(l.debit || 0) - Number(l.credit || 0));
  }));
  // Balance in the account's normal direction = opening balance + activity.
  const balanceOf = (acc) => {
    const act = activity.get(String(acc.code)) || 0;
    const opening = Number(acc.openingBalance || 0);
    return opening + (isDebitNormal(acc.type) ? act : -act);
  };

  const openEditor = (acc) => {
    setEditing({
      code: String(acc.code),
      nameTh: acc.nameTh || '',
      nameEn: acc.nameEn || '',
      parentCode: acc.parentCode || '',
      salesRole: acc.salesRole || '',
      target: balanceOf(acc).toFixed(2),
    });
    setError('');
    setInfo('');
  };

  // Superuser only. Blocked when the account has journal lines or child accounts.
  const deleteAccount = (acc) => {
    const code = String(acc.code);
    const used = journals.some((je) => (je.lines || []).some((l) => String(l.code) === code));
    if (used) return setError(`ลบไม่ได้: บัญชี ${code} มีรายการลงบัญชีแล้ว`);
    if (accounts.some((a) => String(a.parentCode) === code)) return setError(`ลบไม่ได้: บัญชี ${code} มีบัญชีย่อย`);
    if (!window.confirm(`ลบบัญชี ${code} ${acc.nameTh} ?`)) return;
    onDelete(code);
    setError('');
    setInfo(`ลบบัญชี ${code} แล้ว`);
  };

  const saveEdit = () => {
    const acc = accounts.find((a) => String(a.code) === editing.code);
    if (!acc) return setError('ไม่พบบัญชีที่เลือก');
    if (!editing.nameTh.trim()) return setError('กรุณาระบุชื่อบัญชี (ภาษาไทย)');
    if (editing.parentCode && editing.parentCode === String(acc.code)) return setError('บัญชีแม่ต้องไม่ใช่บัญชีตัวเอง');
    if (editing.parentCode && !byCode.has(editing.parentCode)) return setError('ไม่พบบัญชีแม่ที่เลือก');
    const target = Number(editing.target);
    if (editing.target === '' || Number.isNaN(target)) return setError('ยอดคงเหลือต้องเป็นตัวเลข');
    // Opening balance chosen so that the current balance equals the target.
    const act = activity.get(String(acc.code)) || 0;
    const opening = isDebitNormal(acc.type) ? target - act : target + act;
    onUpdate(String(acc.code), {
      nameTh: editing.nameTh.trim(),
      nameEn: editing.nameEn.trim(),
      parentCode: editing.parentCode || '',
      salesRole: editing.salesRole || undefined,
      openingBalance: Math.round(opening * 100) / 100,
    });
    setInfo(`แก้ไขบัญชี ${acc.code} แล้ว`);
    setEditing(null);
  };

  const byCode = new Map(accounts.map((a) => [String(a.code), a]));
  const headers = accounts.filter((a) => a.header);
  const parentLabel = (code) => {
    const p = byCode.get(String(code));
    return p ? `${p.code} ${p.nameTh}` : '';
  };

  const q = search.trim().toLowerCase();
  const visible = accounts.filter((acc) =>
    (typeFilter === 'all' || acc.type === typeFilter) &&
    (!q || acc.code.includes(q) || acc.nameTh.toLowerCase().includes(q) || acc.nameEn.toLowerCase().includes(q)));

  const pgAcc = usePagination(visible);
  const pgRules = usePagination(SALES_POSTING_RULES);

  const handleSave = () => {
    const code = form.code.trim();
    if (!CODE_RE.test(code)) return setError('รหัสบัญชีต้องเป็นตัวเลข 4 หลัก (เช่น 1110) หรือรูปแบบ Express (เช่น 1110-00)');
    if (!form.nameTh.trim()) return setError('กรุณาระบุชื่อบัญชี (ภาษาไทย)');
    if (accounts.some((acc) => acc.code === code)) return setError('รหัสบัญชีนี้มีอยู่แล้ว');
    if (form.parentCode && !byCode.has(form.parentCode)) return setError('ไม่พบบัญชีแม่ที่เลือก');
    onAdd({
      code,
      nameTh: form.nameTh.trim(),
      nameEn: form.nameEn.trim(),
      type: form.type,
      parentCode: form.parentCode || '',
      header: false,
      postable: true,
      salesRole: form.salesRole || undefined,
    });
    setForm(EMPTY_FORM);
    setError('');
    setInfo('');
    setShowForm(false);
  };

  const handleFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setInfo('');
    setError('');
    setImportErrors([]);
    // Excel (incl. the Express export) is read from its first sheet; CSV is parsed as text.
    const isExcel = /\.xlsx?$/i.test(file.name);
    let parsed;
    if (isExcel) {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      parsed = parseAccountsRows(rows);
    } else {
      parsed = parseAccountsCsv(await file.text());
    }
    const { accounts: incoming, errors } = parsed;
    if (incoming.length === 0) {
      setImportErrors(errors);
      setError('ไม่สามารถนำเข้าได้ ตรวจสอบรูปแบบไฟล์');
      return;
    }
    const { merged, added, updated } = mergeAccounts(accounts, incoming);
    const ok = window.confirm(
      `นำเข้า ${incoming.length} บัญชี (เพิ่มใหม่ ${added}, อัปเดต ${updated})` +
      (errors.length ? `\nข้าม ${errors.length} บรรทัดที่มีข้อผิดพลาด` : '') +
      '\n\nดำเนินการต่อหรือไม่?',
    );
    if (!ok) return;
    onReplaceAll(merged);
    setImportErrors(errors);
    setInfo(`นำเข้าสำเร็จ: เพิ่มใหม่ ${added} บัญชี, อัปเดต ${updated} บัญชี`);
  };

  // Admin / superuser: replace the whole chart with the selected template (standard or Express),
  // opening balances = 0. Existing journal entries are kept; only the account list changes.
  const loadTemplate = () => {
    const tpl = COA_TEMPLATES.find((t) => t.key === templateKey);
    const usedCount = journals.length;
    const ok = window.confirm(
      `โหลดผังบัญชี "${tpl.label}"?\n\n` +
      '- บัญชีทั้งหมดจะถูกแทนที่ด้วยผังที่เลือก\n' +
      '- ยอดยกมาของทุกบัญชีจะเป็น 0\n' +
      '- บัญชีที่ตั้งขึ้นเองหรือที่นำเข้าก่อนหน้านี้จะหายไป\n' +
      (usedCount ? `- รายการในสมุดรายวัน ${usedCount} รายการจะยังคงอยู่ (อาจอ้างอิงรหัสบัญชีที่ไม่มีแล้ว)\n` : '') +
      '\nดำเนินการต่อหรือไม่?',
    );
    if (!ok) return;
    onLoadTemplate(templateKey);
    setError('');
    setImportErrors([]);
    setInfo(`โหลดผังบัญชี ${tpl.label} แล้ว`);
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Chart of Accounts (ผังบัญชี)</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,text/csv" onChange={handleFile} style={{ display: 'none' }} />
          {isAdmin && onLoadTemplate && (
            <>
              <select value={templateKey} onChange={(e) => setTemplateKey(e.target.value)} title="เลือกผังบัญชีที่จะโหลด">
                {COA_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <button className="btn btn-outline" onClick={loadTemplate} title="แทนที่ผังบัญชีทั้งหมดด้วยผังที่เลือก">
                <RotateCcw size={18} /> Load chart
              </button>
            </>
          )}
          {canCreate && (
            <button className="btn btn-outline" onClick={() => fileRef.current && fileRef.current.click()} title="CSV หรือ Excel (รวมไฟล์ผังบัญชีจาก Express)">
              <Upload size={18} /> Import CSV / Excel
            </button>
          )}
          {canCreate && (
            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
              <Plus size={18} /> Add Account
            </button>
          )}
        </div>
      </div>

      {(info || error || importErrors.length > 0) && (
        <div className="card" style={{ marginBottom: 16 }}>
          {info && <div style={{ color: '#16a34a' }}>{info}</div>}
          {error && <div style={{ color: '#dc2626' }}>{error}</div>}
          {importErrors.length > 0 && (
            <div style={{ color: '#b45309', marginTop: 8, fontSize: 13 }}>
              <strong>รายการที่ข้าม:</strong>
              <ul style={{ margin: '4px 0 0 18px' }}>
                {importErrors.slice(0, 20).map((m) => <li key={m}>{m}</li>)}
                {importErrors.length > 20 && <li>และอีก {importErrors.length - 20} รายการ</li>}
              </ul>
            </div>
          )}
        </div>
      )}

      {ledgerAcc && (
        <AccountLedgerModal
          acc={ledgerAcc}
          journals={journals}
          balance={balanceOf(ledgerAcc)}
          onClose={() => setLedgerAcc(null)}
        />
      )}

      {editing && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) { setEditing(null); setError(''); } }}
        >
        <div className="card" style={{ width: 'min(760px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}>
          <div className="card-header"><span className="card-title">Edit account {editing.code} (แก้ไขบัญชี)</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label>ชื่อบัญชี (ไทย)</label>
              <input value={editing.nameTh} onChange={(e) => setEditing({ ...editing, nameTh: e.target.value })} />
            </div>
            <div>
              <label>Account name (English)</label>
              <input value={editing.nameEn} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} />
            </div>
            <div>
              <label>บัญชีแม่ (Parent)</label>
              <select value={editing.parentCode} onChange={(e) => setEditing({ ...editing, parentCode: e.target.value })}>
                <option value="">— ตามรหัสอัตโนมัติ —</option>
                {headers.filter((h) => String(h.code) !== editing.code).map((h) => <option key={h.code} value={h.code}>{h.code} {h.nameTh}</option>)}
              </select>
            </div>
            <div>
              <label>ใช้ในการขาย</label>
              <select value={editing.salesRole} onChange={(e) => setEditing({ ...editing, salesRole: e.target.value })}>
                <option value="">— ไม่ใช้ —</option>
                {Object.entries(SALES_ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label>ยอดคงเหลือ (Balance)</label>
              <input type="number" step="0.01" value={editing.target} onChange={(e) => setEditing({ ...editing, target: e.target.value })} />
            </div>
          </div>
          <div className="text-muted" style={{ fontSize: 13, marginTop: 8 }}>
            ยอดคงเหลือ: ระบบจะปรับยอดยกมา (opening balance) ให้ยอดรวมรวมรายการลงบัญชีเท่ากับค่าที่ระบุ
          </div>
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={saveEdit}>Save account</button>
            <button className="btn btn-outline" onClick={() => { setEditing(null); setError(''); }}>Cancel</button>
          </div>
        </div>
        </div>
      )}

      {showForm && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><span className="card-title">New account</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label>รหัสบัญชี (4 หลัก หรือ 0000-00)</label>
              <input value={form.code} maxLength={7} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div>
              <label>ชื่อบัญชี (ไทย)</label>
              <input value={form.nameTh} onChange={(e) => setForm({ ...form, nameTh: e.target.value })} />
            </div>
            <div>
              <label>Account name (English)</label>
              <input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
            </div>
            <div>
              <label>หมวดบัญชี</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(ACCOUNT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label>บัญชีแม่ (Parent)</label>
              <select value={form.parentCode} onChange={(e) => setForm({ ...form, parentCode: e.target.value })}>
                <option value="">— ตามรหัสอัตโนมัติ —</option>
                {headers.map((h) => <option key={h.code} value={h.code}>{h.code} {h.nameTh}</option>)}
              </select>
            </div>
            <div>
              <label>ใช้ในการขาย</label>
              <select value={form.salesRole} onChange={(e) => setForm({ ...form, salesRole: e.target.value })}>
                <option value="">— ไม่ใช้ —</option>
                {Object.entries(SALES_ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={handleSave}>Save account</button>
            <button className="btn btn-outline" onClick={() => { setShowForm(false); setError(''); }}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <input placeholder="ค้นหารหัสหรือชื่อบัญชี" value={search} onChange={(e) => setSearch(e.target.value)} style={{ flex: 1 }} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">ทุกหมวด</option>
            {Object.entries(ACCOUNT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>รหัส</th>
              <th>ชื่อบัญชี</th>
              <th>Account name</th>
              <th>บัญชีแม่ (Parent)</th>
              <th>หมวด</th>
              <th>ใช้ในการขาย</th>
              <th className="text-end">ยอดคงเหลือ (Balance)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={8} className="text-center text-muted">ไม่พบบัญชี</td></tr>
            ) : pgAcc.pageItems.map((acc) => {
              const bal = balanceOf(acc);
              return (
              <tr key={acc.code} style={acc.header ? { fontWeight: 600, background: '#f5f3ff' } : undefined}>
                <td>{acc.code}</td>
                <td style={{ paddingLeft: acc.parentCode ? 24 : 8 }}>{acc.nameTh}</td>
                <td>{acc.nameEn}</td>
                <td className="text-muted">{parentLabel(acc.parentCode) || '—'}</td>
                <td>{ACCOUNT_TYPES[acc.type]}</td>
                <td>
                  {acc.salesRole && <span className="badge badge-confirmed">{SALES_ROLE_LABELS[acc.salesRole]}</span>}
                </td>
                <td className="text-end" style={{ color: bal < 0 ? '#dc2626' : undefined }}>
                  {acc.header ? '' : money(bal)}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12, marginRight: 6 }} onClick={() => setLedgerAcc(acc)}>
                    ดู
                  </button>
                  {canEdit && (
                    <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12, marginRight: 6 }} onClick={() => openEditor(acc)}>
                      Edit
                    </button>
                  )}
                  {isSuperuser && onDelete && (
                    <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12, color: '#dc2626', borderColor: '#dc2626' }} onClick={() => deleteAccount(acc)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination pg={pgAcc} />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Import format (CSV)</span></div>
        <div className="text-muted" style={{ fontSize: 13 }}>
          Columns: <code>code, name_th, name_en, type, parent_code</code> (first row may be a header).
          <br />
          type = asset / liability / equity / revenue / expense. parent_code is optional; if empty it is worked out from the code (e.g. 1110 → 1100 → 1000).
          Accounts with an existing code are updated; new codes are added.
        </div>
      </div>

      <div className="card">
        <div className="card-header"><span className="card-title">Where sales activities post (การลงบัญชีการขาย)</span></div>
        <table className="table">
          <thead>
            <tr>
              <th>กิจกรรมขาย</th>
              <th>รายการบัญชี</th>
              <th>หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
            {pgRules.pageItems.map((rule) => (
              <tr key={rule.activity}>
                <td>{rule.activity}</td>
                <td>
                  {rule.lines.length === 0 ? '—' : rule.lines.map((l) => {
                    const acc = byCode.get(l.code);
                    return (
                      <div key={l.code}>
                        <strong>{l.side}</strong> {l.code} {acc ? acc.nameTh : ''} <span className="text-muted">— {l.desc}</span>
                      </div>
                    );
                  })}
                </td>
                <td>{rule.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pgRules} />
      </div>
    </div>
  );
}
