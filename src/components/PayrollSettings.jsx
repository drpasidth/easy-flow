import React, { useState } from 'react';
import { Save, RotateCcw, Plus, Trash2, Download, Upload } from 'lucide-react';
import { DEFAULT_PAYROLL_SETTINGS, normalizePayrollSettings } from '../utils/payroll';
import { exportEmployees, readSpreadsheet, parseEmployeeRows, mergeEmployees } from '../utils/payrollEmployeeIO';

// Settings > Payroll Settings: personal allowances, social security, expense deduction and tax brackets.
// Saved as one record in SQLite (collection "payrollSettings").

const NUMBER_FIELDS = [
  ['personalAllowance', 'ค่าลดหย่อนส่วนตัว (บาท/ปี)'],
  ['spouseAllowance', 'ค่าลดหย่อนคู่สมรสที่ไม่มีเงินได้ (บาท/ปี)'],
  ['childAllowance', 'ค่าลดหย่อนบุตร (บาท/คน/ปี)'],
  ['parentAllowance', 'ค่าลดหย่อนบิดามารดา (บาท/คน/ปี)'],
  ['expenseRate', 'ค่าใช้จ่ายเหมา (%)'],
  ['expenseMax', 'ค่าใช้จ่ายเหมา เพดาน (บาท/ปี)'],
  ['ssoRate', 'ประกันสังคม อัตราพนักงาน (%)'],
  ['ssoMaxMonthly', 'ประกันสังคม เพดานเงินเดือน (บาท/เดือน)'],
];

const toForm = (s) => {
  const n = normalizePayrollSettings(s);
  const form = {};
  NUMBER_FIELDS.forEach(([k]) => { form[k] = String(n[k] ?? ''); });
  form.brackets = n.brackets.map((b) => ({ upTo: b.upTo == null ? '' : String(b.upTo), rate: String(b.rate) }));
  return form;
};

export default function PayrollSettings({ settings, onSave, employees = [], onImportEmployees, canEdit = true, canEditEmployees = canEdit }) {
  const [form, setForm] = useState(() => toForm(settings));
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [importErrors, setImportErrors] = useState([]);
  const set = (patch) => { setMessage(''); setForm((f) => ({ ...f, ...patch })); };

  // Employee import: read the file, validate rows, confirm, then merge by employee code.
  const handleImport = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file || !onImportEmployees) return;
    setMessage('');
    setError('');
    setImportErrors([]);
    let parsed;
    try {
      parsed = parseEmployeeRows(await readSpreadsheet(file));
    } catch (err) {
      return setError(`อ่านไฟล์ไม่ได้: ${err.message}`);
    }
    const { records, errors } = parsed;
    if (records.length === 0) {
      setImportErrors(errors);
      return setError('ไม่สามารถนำเข้าได้ ตรวจสอบรูปแบบไฟล์');
    }
    const { merged, added, updated } = mergeEmployees(employees, records);
    const ok = window.confirm(
      `นำเข้าพนักงาน ${records.length} คน (เพิ่มใหม่ ${added}, อัปเดต ${updated})` +
      (errors.length ? `\nข้าม ${errors.length} บรรทัดที่มีข้อผิดพลาด` : '') +
      '\n\nดำเนินการต่อหรือไม่?',
    );
    if (!ok) return;
    onImportEmployees(merged);
    setImportErrors(errors);
    setMessage(`นำเข้าสำเร็จ: เพิ่มใหม่ ${added} คน, อัปเดต ${updated} คน`);
  };
  const setBracket = (i, patch) => set({ brackets: form.brackets.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const addBracket = () => set({ brackets: [...form.brackets, { upTo: '', rate: '35' }] });
  const removeBracket = (i) => set({ brackets: form.brackets.filter((_, j) => j !== i) });

  const save = () => {
    for (const [k] of NUMBER_FIELDS) {
      const v = form[k];
      if (v === '' || !(Number(v) >= 0)) return setError('กรุณากรอกตัวเลขที่ไม่ติดลบในทุกช่องของค่าลดหย่อนและประกันสังคม');
    }
    const brackets = form.brackets.map((b) => ({ upTo: b.upTo === '' ? null : Number(b.upTo), rate: Number(b.rate) }));
    if (!brackets.length) return setError('ต้องมีขั้นภาษีอย่างน้อย 1 ขั้น');
    for (let i = 0; i < brackets.length; i += 1) {
      const b = brackets[i];
      const isLast = i === brackets.length - 1;
      if (!(b.rate >= 0 && b.rate <= 100)) return setError(`อัตราภาษีขั้นที่ ${i + 1} ต้องอยู่ระหว่าง 0–100`);
      if (isLast && b.upTo !== null) return setError('ขั้นสุดท้ายต้องเว้นช่องสูงสุดว่าง (ไม่จำกัด)');
      if (!isLast && (b.upTo === null || Number.isNaN(b.upTo))) return setError(`ขั้นที่ ${i + 1} ต้องกรอกยอดเงินได้สูงสุด`);
      if (i > 0 && b.upTo !== null && !(b.upTo > brackets[i - 1].upTo)) return setError(`ขั้นที่ ${i + 1} ต้องมากกว่าขั้นก่อนหน้า`);
    }
    setError('');
    const next = { brackets };
    NUMBER_FIELDS.forEach(([k]) => { next[k] = Number(form[k]); });
    onSave(next);
    setMessage('บันทึกการตั้งค่าเงินเดือนแล้ว');
  };

  const restoreDefaults = () => {
    setForm(toForm(DEFAULT_PAYROLL_SETTINGS));
    setMessage('');
    setError('กดบันทึกเพื่อใช้ค่าเริ่มต้น');
  };

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div className="page-title">ตั้งค่าเงินเดือน (Payroll Settings)</div>
        {canEdit && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline" onClick={restoreDefaults}><RotateCcw size={16} /> ค่าเริ่มต้น</button>
            <button className="btn btn-success" onClick={save}><Save size={16} /> บันทึก</button>
          </div>
        )}
      </div>
      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}
      {message && <div className="card" style={{ color: '#16a34a', marginBottom: 12 }}>{message}</div>}
      <div className="text-muted" style={{ marginBottom: 12, fontSize: 12 }}>
        ค่าเริ่มต้นเป็นอัตราทั่วไปของบุคคลธรรมดา กรุณาตรวจสอบกับกรมสรรพากรและประกันสังคมก่อนใช้งานจริง
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="page-title" style={{ fontSize: 16, marginBottom: 8 }}>ข้อมูลพนักงาน (นำเข้า / ส่งออก)</div>
        <div className="text-muted" style={{ fontSize: 12, marginBottom: 12 }}>
          นำเข้าไฟล์ Excel (.xlsx) หรือ CSV ที่มีแถวแรกเป็นหัวคอลัมน์ ถ้ารหัสพนักงานตรงกับที่มีอยู่แล้ว ระบบจะอัปเดตข้อมูลเดิม
          ถ้าไม่มีรหัสหรือรหัสใหม่ ระบบจะเพิ่มพนักงานใหม่ (ไม่ลบพนักงานเดิม)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={() => exportEmployees(employees, 'payroll-employees', 'xlsx')}>
            <Download size={16} /> ส่งออก Excel
          </button>
          <button className="btn btn-outline" onClick={() => exportEmployees(employees, 'payroll-employees', 'csv')}>
            <Download size={16} /> ส่งออก CSV
          </button>
          <button className="btn btn-outline" onClick={() => exportEmployees([], 'payroll-employees-template', 'xlsx')}>
            <Download size={16} /> ดาวน์โหลดแม่แบบ
          </button>
          {canEditEmployees && onImportEmployees && (
            <label className="btn btn-primary" style={{ cursor: 'pointer', margin: 0 }}>
              <Upload size={16} /> นำเข้าพนักงาน
              <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleImport} />
            </label>
          )}
        </div>
        <div className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
          จำนวนพนักงานปัจจุบัน: {employees.length} คน
        </div>
        {importErrors.length > 0 && (
          <div style={{ marginTop: 12, color: '#b45309', fontSize: 13 }}>
            <div>ข้อผิดพลาดที่ข้ามไป ({importErrors.length} รายการ):</div>
            <ul style={{ margin: '4px 0 0 18px', maxHeight: 160, overflowY: 'auto' }}>
              {importErrors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          </div>
        )}
      </div>

      <div className="card">
        <div className="page-title" style={{ fontSize: 16, marginBottom: 12 }}>ค่าลดหย่อนและค่าใช้จ่าย</div>
        <div className="row-2">
          {NUMBER_FIELDS.slice(0, 4).map(([k, label]) => (
            <div className="col" key={k} style={{ marginBottom: 12 }}>
              <label>{label}</label>
              <input type="number" min="0" step="0.01" value={form[k]} disabled={!canEdit} onChange={(e) => set({ [k]: e.target.value })} />
            </div>
          ))}
        </div>
        <div className="row-2">
          {NUMBER_FIELDS.slice(4, 6).map(([k, label]) => (
            <div className="col" key={k} style={{ marginBottom: 12 }}>
              <label>{label}</label>
              <input type="number" min="0" step="0.01" value={form[k]} disabled={!canEdit} onChange={(e) => set({ [k]: e.target.value })} />
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="page-title" style={{ fontSize: 16, marginBottom: 12 }}>ประกันสังคม</div>
        <div className="row-2">
          {NUMBER_FIELDS.slice(6, 8).map(([k, label]) => (
            <div className="col" key={k} style={{ marginBottom: 12 }}>
              <label>{label}</label>
              <input type="number" min="0" step="0.01" value={form[k]} disabled={!canEdit} onChange={(e) => set({ [k]: e.target.value })} />
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="page-title" style={{ fontSize: 16, marginBottom: 12 }}>อัตราภาษีเงินได้บุคคลธรรมดา (ก้าวหน้า)</div>
        <table className="table">
          <thead>
            <tr>
              <th>ขั้น</th>
              <th>เงินได้สุทธิสูงสุดของขั้น (บาท/ปี)</th>
              <th className="text-end">อัตราภาษี (%)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {form.brackets.map((b, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={b.upTo}
                    disabled={!canEdit}
                    placeholder={i === form.brackets.length - 1 ? 'ไม่จำกัด' : ''}
                    onChange={(e) => setBracket(i, { upTo: e.target.value })}
                  />
                </td>
                <td className="text-end">
                  <input type="number" min="0" max="100" step="0.01" style={{ width: 90 }} value={b.rate} disabled={!canEdit} onChange={(e) => setBracket(i, { rate: e.target.value })} />
                </td>
                <td style={{ textAlign: 'right' }}>
                  {canEdit && form.brackets.length > 1 && (
                    <button className="btn btn-outline btn-sm" title="ลบขั้น" style={{ color: '#dc2626' }} onClick={() => removeBracket(i)}><Trash2 size={14} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {canEdit && (
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-outline btn-sm" onClick={addBracket}><Plus size={14} /> เพิ่มขั้น</button>
          </div>
        )}
        <div className="text-muted" style={{ marginTop: 8, fontSize: 12 }}>
          ขั้นแรกนับจาก 0 บาท; ขั้นสุดท้ายต้องเว้นช่องสูงสุดว่างไว้ (ไม่จำกัด) เมื่อเพิ่มขั้นใหม่ ให้กรอกยอดสูงสุดของขั้นก่อนหน้า
        </div>
      </div>
    </div>
  );
}
