import React, { useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { useAuth } from './AuthGate';

export const DEFAULT_CURRENCIES = [
  { code: 'THB', nameTh: 'บาท', nameEn: 'Thai Baht', symbol: '฿', rate: 1, base: true, active: true },
  { code: 'USD', nameTh: 'ดอลลาร์สหรัฐ', nameEn: 'US Dollar', symbol: '$', rate: 35, base: false, active: true },
  { code: 'EUR', nameTh: 'ยูโร', nameEn: 'Euro', symbol: '€', rate: 38, base: false, active: true },
  { code: 'JPY', nameTh: 'เยนญี่ปุ่น', nameEn: 'Japanese Yen', symbol: '¥', rate: 0.23, base: false, active: true },
  { code: 'CNY', nameTh: 'หยวนจีน', nameEn: 'Chinese Yuan', symbol: '¥', rate: 4.9, base: false, active: true },
  { code: 'GBP', nameTh: 'ปอนด์อังกฤษ', nameEn: 'British Pound', symbol: '£', rate: 44, base: false, active: true },
  { code: 'SGD', nameTh: 'ดอลลาร์สิงคโปร์', nameEn: 'Singapore Dollar', symbol: 'S$', rate: 26, base: false, active: true },
];

const EMPTY = { code: '', nameTh: '', nameEn: '', symbol: '', rate: '1', active: true };

export default function Currencies({ currencies, onChange }) {
  const { can } = useAuth();
  const canCreate = can('currencies', 'create');
  const canEdit = can('currencies', 'edit');
  const canDelete = can('currencies', 'delete');
  const [form, setForm] = useState(null); // { mode: 'add'|'edit', ...fields }
  const [error, setError] = useState('');

  const base = currencies.find((c) => c.base);

  const openAdd = () => { setForm({ mode: 'add', ...EMPTY }); setError(''); };
  const openEdit = (c) => { setForm({ mode: 'edit', ...c, rate: String(c.rate) }); setError(''); };

  const save = () => {
    const code = form.code.trim().toUpperCase();
    const rate = Number(form.rate);
    if (!/^[A-Z]{3}$/.test(code)) return setError('รหัสสกุลเงินต้องเป็นตัวอักษร 3 ตัว (เช่น USD)');
    if (!form.nameTh.trim()) return setError('กรุณาระบุชื่อสกุลเงิน (ภาษาไทย)');
    if (!(rate > 0)) return setError('อัตราแลกเปลี่ยนต้องมากกว่า 0');
    if (form.mode === 'add' && currencies.some((c) => c.code === code)) return setError('รหัสสกุลเงินนี้มีอยู่แล้ว');
    const item = {
      code,
      nameTh: form.nameTh.trim(),
      nameEn: form.nameEn.trim(),
      symbol: form.symbol.trim(),
      rate: form.base ? 1 : rate,
      base: !!form.base,
      active: !!form.active,
    };
    if (form.mode === 'add') onChange([...currencies, item]);
    else onChange(currencies.map((c) => (c.code === form.code ? { ...c, ...item } : c)));
    setForm(null);
  };

  const remove = (c) => {
    if (c.base) return;
    if (!window.confirm(`ลบสกุลเงิน ${c.code} ?`)) return;
    onChange(currencies.filter((x) => x.code !== c.code));
  };

  const setBase = (c) => {
    onChange(currencies.map((x) => ({ ...x, base: x.code === c.code, rate: x.code === c.code ? 1 : x.rate })));
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Currencies (สกุลเงิน)</div>
        {canCreate && <button className="btn btn-primary" onClick={openAdd}><Plus size={18} /> Add Currency</button>}
      </div>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">{form.mode === 'add' ? 'New currency' : `Edit ${form.code}`}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
            <div>
              <label>รหัส (ISO)</label>
              <input value={form.code} maxLength={3} disabled={form.mode === 'edit'}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <label>ชื่อ (ไทย)</label>
              <input value={form.nameTh} onChange={(e) => setForm({ ...form, nameTh: e.target.value })} />
            </div>
            <div>
              <label>Name (English)</label>
              <input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
            </div>
            <div>
              <label>สัญลักษณ์</label>
              <input value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} />
            </div>
            <div>
              <label>อัตราแลกเปลี่ยน (ต่อ 1 หน่วย เป็น {base ? base.code : 'base'})</label>
              <input type="number" step="0.0001" min="0" value={form.rate} disabled={form.base}
                onChange={(e) => setForm({ ...form, rate: e.target.value })} />
            </div>
            <div>
              <label>สถานะ</label>
              <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">ใช้งาน</option>
                <option value="0">ปิดใช้งาน</option>
              </select>
            </div>
          </div>
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            {(form?.mode === 'add' ? canCreate : canEdit) && <button className="btn btn-primary" onClick={save}>Save currency</button>}
            <button className="btn btn-outline" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>รหัส</th>
              <th>ชื่อ (ไทย)</th>
              <th>Name</th>
              <th>สัญลักษณ์</th>
              <th className="text-end">อัตรา (ต่อ {base ? base.code : '-'})</th>
              <th>สถานะ</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {currencies.map((c) => (
              <tr key={c.code}>
                <td>{c.code} {c.base && <span className="badge badge-confirmed">base</span>}</td>
                <td>{c.nameTh}</td>
                <td>{c.nameEn}</td>
                <td>{c.symbol}</td>
                <td className="text-end">{Number(c.rate).toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                <td>{c.active ? 'ใช้งาน' : 'ปิดใช้งาน'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {canEdit && <><button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => openEdit(c)}><Edit size={14} /> Edit</button>{' '}</>}
                  {!c.base && (
                    <>
                      {canEdit && <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => setBase(c)}>Set as base</button>}{' '}
                      {canDelete && <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => remove(c)}><Trash2 size={14} /></button>}
                    </>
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
