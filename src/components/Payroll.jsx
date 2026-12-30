import React, { useState } from 'react';
import { Plus, Edit, Trash2, Save, ArrowLeft, RefreshCw, UserPlus, Wallet, RotateCcw } from 'lucide-react';
import { PAY_TYPES, calcPayrollRow, annualSummaryRows, monthlyWithholdingBreakdown } from '../utils/payroll';
import { bankAccountOptions, buildPayrollJournalLines, payrollCashCode } from '../utils/bankPosting';

// Financial Management > เงินเดือน (Payroll): employee list, monthly pay and the yearly ภ.ง.ด.91 summary.
// Data is kept in SQLite: payrollEmployees, payrollRuns (one row per employee per month).

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const thisPeriod = () => todayISO().slice(0, 7);
const TH_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
// "2026-06" -> "มิถุนายน 2026"
const thaiMonthLabel = (ym) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(ym || ''));
  return m ? `${TH_MONTHS[Number(m[2]) - 1]} ${m[1]}` : '—';
};
// "2026-06-30" -> "30/06/2026"
const formatDateDMY = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
};
// Last day of a YYYY-MM period, used as the default pay date.
const lastDayOf = (period) => {
  const [y, m] = period.split('-').map(Number);
  return `${period}-${pad(new Date(y, m, 0).getDate())}`;
};

const blankEmployee = () => ({
  id: null, code: '', name: '', idCard: '', position: '', payType: 'monthly', rate: '',
  startDate: todayISO(), socialSecurity: true, spouse: false, children: 0, parents: 0,
  otherDeductionYear: 0, active: true,
});

export default function Payroll({ employees = [], setEmployees, runs = [], setRuns, settings, accounts = [], onPaySalary, onResetPeriod, canCreate = true, canEdit = true, canDelete = true }) {
  const [tab, setTab] = useState('monthly');
  const [period, setPeriod] = useState(thisPeriod());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [editing, setEditing] = useState(null); // employee being edited (null = list)

  const saveEmployee = (rec) => setEmployees((prev) => (prev.some((e) => e.id === rec.id)
    ? prev.map((e) => (e.id === rec.id ? rec : e))
    : [...prev, rec]));
  const deleteEmployee = (id) => setEmployees((prev) => prev.filter((e) => e.id !== id));

  const TABS = [
    ['monthly', 'คำนวณเงินเดือนรายเดือน'],
    ['employees', 'รายชื่อพนักงาน'],
    ['annual', 'สรุปภาษี ภ.ง.ด.91 (รายปี)'],
  ];

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div className="page-title">เงินเดือน (Payroll)</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {TABS.map(([key, label]) => (
            <button
              key={key}
              className={`btn ${tab === key ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => { setTab(key); setEditing(null); }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'employees' && (
        editing ? (
          <EmployeeForm
            employee={editing.id ? editing : null}
            employees={employees}
            onCancel={() => setEditing(null)}
            onSave={(rec) => { saveEmployee(rec); setEditing(null); }}
          />
        ) : (
          <EmployeeList
            employees={employees}
            onAdd={() => setEditing(blankEmployee())}
            onEdit={(e) => setEditing(e)}
            onDelete={deleteEmployee}
            canCreate={canCreate}
            canEdit={canEdit}
            canDelete={canDelete}
          />
        )
      )}

      {tab === 'monthly' && (
        <MonthlyPayroll
          employees={employees}
          runs={runs}
          setRuns={setRuns}
          settings={settings}
          accounts={accounts}
          onPaySalary={onPaySalary}
          onResetPeriod={onResetPeriod}
          period={period}
          setPeriod={setPeriod}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
        />
      )}

      {tab === 'annual' && (
        <AnnualTax employees={employees} runs={runs} settings={settings} year={year} setYear={setYear} />
      )}
    </div>
  );
}

function EmployeeList({ employees, onAdd, onEdit, onDelete, canCreate, canEdit, canDelete }) {
  const list = employees.slice().sort((a, b) => String(a.code).localeCompare(String(b.code)));
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        {canCreate && <button className="btn btn-primary" onClick={onAdd}><Plus size={16} /> เพิ่มพนักงาน</button>}
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>รหัส</th>
            <th>ชื่อ-นามสกุล</th>
            <th>ตำแหน่ง</th>
            <th>ประเภท</th>
            <th className="text-end">อัตราค่าจ้าง (บาท)</th>
            <th className="text-center">ประกันสังคม</th>
            <th className="text-center">คู่สมรส</th>
            <th className="text-center">บุตร</th>
            <th className="text-center">สถานะ</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.length === 0 && (
            <tr><td colSpan={10} className="text-center text-muted">ยังไม่มีรายชื่อพนักงาน</td></tr>
          )}
          {list.map((e) => (
            <tr key={e.id}>
              <td>{e.code}</td>
              <td>{e.name}</td>
              <td>{e.position || '—'}</td>
              <td>{PAY_TYPES[e.payType] || '—'}</td>
              <td className="text-end">{money(e.rate)}{e.payType === 'daily' ? ' /วัน' : ' /เดือน'}</td>
              <td className="text-center">{e.socialSecurity ? '✓' : '—'}</td>
              <td className="text-center">{e.spouse ? '✓' : '—'}</td>
              <td className="text-center">{Number(e.children) || 0}</td>
              <td className="text-center">{e.active === false ? 'ลาออก' : 'ทำงาน'}</td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                {canEdit && <button className="btn btn-outline btn-sm" title="แก้ไข" onClick={() => onEdit(e)}><Edit size={14} /></button>}{' '}
                {canDelete && <button className="btn btn-outline btn-sm" title="ลบ" style={{ color: '#dc2626' }} onClick={() => { if (window.confirm(`ลบพนักงาน ${e.name}?`)) onDelete(e.id); }}><Trash2 size={14} /></button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmployeeForm({ employee, employees, onSave, onCancel }) {
  const [form, setForm] = useState(() => (employee ? { ...employee, rate: String(employee.rate ?? '') } : blankEmployee()));
  const [error, setError] = useState('');
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = () => {
    if (!form.name.trim()) return setError('กรุณากรอกชื่อพนักงาน');
    const rate = Number(form.rate);
    if (!(rate > 0)) return setError(form.payType === 'daily' ? 'กรุณากรอกค่าจ้างรายวัน (มากกว่า 0)' : 'กรุณากรอกเงินเดือน (มากกว่า 0)');
    let code = form.code.trim();
    if (!code) {
      let n = employees.length + 1;
      while (employees.some((e) => e.code === `EMP${pad(n)}`)) n += 1;
      code = `EMP${pad(n)}`;
    }
    if (employees.some((e) => e.code === code && e.id !== form.id)) return setError(`รหัสพนักงาน ${code} ซ้ำ`);
    setError('');
    onSave({
      ...form,
      id: form.id || String(Date.now()),
      code,
      name: form.name.trim(),
      idCard: form.idCard.replace(/\s/g, ''),
      rate,
      children: Math.max(0, Math.floor(Number(form.children) || 0)),
      parents: Math.max(0, Math.floor(Number(form.parents) || 0)),
      otherDeductionYear: Math.max(0, Number(form.otherDeductionYear) || 0),
    });
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="page-title">{employee ? 'แก้ไขข้อมูลพนักงาน' : 'เพิ่มพนักงาน'}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}><ArrowLeft size={16} /> กลับ</button>
          <button className="btn btn-success" onClick={save}><Save size={16} /> บันทึก</button>
        </div>
      </div>
      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}
      <div className="card">
        <div className="row-2">
          <div className="col">
            <label>รหัสพนักงาน (เว้นว่างเพื่อให้ระบบกำหนด)</label>
            <input value={form.code} onChange={(e) => set({ code: e.target.value })} />
          </div>
          <div className="col">
            <label>ชื่อ-นามสกุล</label>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>เลขบัตรประชาชน (ไม่บังคับ)</label>
            <input value={form.idCard} onChange={(e) => set({ idCard: e.target.value })} maxLength={17} />
          </div>
          <div className="col">
            <label>ตำแหน่ง</label>
            <input value={form.position} onChange={(e) => set({ position: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>ประเภทการจ่าย</label>
            <select value={form.payType} onChange={(e) => set({ payType: e.target.value })}>
              <option value="monthly">รายเดือน (เงินเดือน)</option>
              <option value="daily">รายวัน (ค่าจ้างต่อวัน)</option>
            </select>
          </div>
          <div className="col">
            <label>{form.payType === 'daily' ? 'ค่าจ้างต่อวัน (บาท)' : 'เงินเดือน (บาท)'}</label>
            <input type="number" min="0" step="0.01" value={form.rate} onChange={(e) => set({ rate: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>วันที่เริ่มงาน</label>
            <input type="date" value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </div>
          <div className="col">
            <label>สถานะ</label>
            <select value={form.active ? 'active' : 'inactive'} onChange={(e) => set({ active: e.target.value === 'active' })}>
              <option value="active">ทำงานอยู่</option>
              <option value="inactive">ลาออกแล้ว (ไม่ดึงเข้าเดือนใหม่)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="page-title" style={{ fontSize: 16, marginBottom: 12 }}>ค่าลดหย่อนและประกันสังคม</div>
        <div className="row-2">
          <div className="col">
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={!!form.socialSecurity} onChange={(e) => set({ socialSecurity: e.target.checked })} />
              หักประกันสังคม
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <input type="checkbox" checked={!!form.spouse} onChange={(e) => set({ spouse: e.target.checked })} />
              มีคู่สมรสที่ไม่มีเงินได้ (ลดหย่อนคู่สมรส)
            </label>
          </div>
          <div className="col">
            <label>จำนวนบุตรที่ลดหย่อนได้ (คน)</label>
            <input type="number" min="0" step="1" value={form.children} onChange={(e) => set({ children: e.target.value })} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="col">
            <label>จำนวนบิดามารดาที่อุปการะ (คน)</label>
            <input type="number" min="0" step="1" value={form.parents} onChange={(e) => set({ parents: e.target.value })} />
          </div>
          <div className="col">
            <label>ค่าลดหย่อนอื่น ๆ ต่อปี (ประกันชีวิต, กองทุนฯ ฯลฯ) (บาท)</label>
            <input type="number" min="0" step="0.01" value={form.otherDeductionYear} onChange={(e) => set({ otherDeductionYear: e.target.value })} />
          </div>
        </div>
      </div>
    </>
  );
}

function MonthlyPayroll({ employees, runs, setRuns, settings, accounts, onPaySalary, onResetPeriod, period, setPeriod, canCreate, canEdit, canDelete }) {
  const [paying, setPaying] = useState(false);
  const [payNotice, setPayNotice] = useState('');
  const rows = runs
    .filter((r) => r.period === period)
    .slice()
    .sort((a, b) => String(a.code).localeCompare(String(b.code)));
  const payDate = rows[0]?.payDate || lastDayOf(period);
  // Paid rows are locked. A month can be paid in several batches: only checked, unpaid rows are paid.
  const unpaid = rows.filter((r) => !r.paid);
  const isPaid = rows.some((r) => r.paid);
  // Employee codes already paid this month. An unpaid row with one of these codes is a duplicate and cannot be paid.
  const paidCodes = new Set(rows.filter((r) => r.paid).map((r) => String(r.code)));
  const isDup = (r) => !r.paid && paidCodes.has(String(r.code));
  const [unchecked, setUnchecked] = useState(() => new Set()); // ids the user unticked; unpaid rows are ticked by default
  const isChecked = (r) => !r.paid && !isDup(r) && !unchecked.has(r.id);
  const toPay = unpaid.filter(isChecked);
  const allChecked = unpaid.length > 0 && toPay.length === unpaid.length;
  const toggleRow = (id) => setUnchecked((prev) => {
    const s = new Set(prev);
    if (s.has(id)) s.delete(id); else s.add(id);
    return s;
  });
  const toggleAll = () => setUnchecked(allChecked ? new Set(unpaid.map((r) => r.id)) : new Set());

  // Pay rate, name and type always come from the employee list. Money comes from the calculation.
  const recalc = (row, patch = {}) => {
    const emp = employees.find((e) => e.id === row.employeeId);
    const snap = emp ? { code: emp.code, name: emp.name, payType: emp.payType, rate: emp.rate } : {};
    return calcPayrollRow({ ...row, ...patch, ...snap }, emp, settings);
  };
  const updateRow = (id, patch) => setRuns((prev) => prev.map((r) => (r.id === id && !r.paid ? recalc(r, patch) : r)));
  const setPayDate = (v) => setRuns((prev) => prev.map((r) => (r.period === period && !r.paid ? { ...r, payDate: v } : r)));
  const recalcAll = () => setRuns((prev) => prev.map((r) => (r.period === period && !r.paid ? recalc(r) : r)));
  const removeRow = (id) => setRuns((prev) => prev.filter((r) => !(r.id === id && !r.paid)));

  const addAll = () => {
    const have = new Set(rows.map((r) => r.employeeId));
    const add = employees
      .filter((e) => e.active !== false && !have.has(e.id))
      .map((e) => calcPayrollRow({
        id: `${period}-${e.id}`, period, payDate, employeeId: e.id, code: e.code, name: e.name,
        payType: e.payType, rate: e.rate, days: 0, otherIncome: 0, otherDeduction: 0,
      }, e, settings));
    if (add.length) setRuns((prev) => [...prev, ...add]);
  };

  const tot = rows.reduce((a, r) => ({
    gross: a.gross + r.gross, sso: a.sso + r.sso, tax: a.tax + r.taxWithheld, ded: a.ded + (Number(r.otherDeduction) || 0), net: a.net + r.net,
  }), { gross: 0, sso: 0, tax: 0, ded: 0, net: 0 });

  const numInput = (row, field, width = 110) => (
    <input
      type="number"
      min="0"
      step={field === 'days' ? '0.5' : '0.01'}
      style={{ width }}
      value={row[field] ?? ''}
      disabled={!canEdit || !!row.paid}
      onChange={(e) => updateRow(row.id, { [field]: e.target.value })}
    />
  );

  return (
    <>
      <div className="card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>เดือนที่จ่าย
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ marginLeft: 8 }} />
        </label>
        <label>วันที่จ่ายเงิน
          <input type="date" value={payDate} disabled={!canEdit || unpaid.length === 0} onChange={(e) => setPayDate(e.target.value)} style={{ marginLeft: 8 }} />
        </label>
        {isPaid && (
          <span className="badge badge-confirmed">จ่ายแล้ว {rows.length - unpaid.length} คน</span>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {canCreate && <button className="btn btn-primary" onClick={addAll}><UserPlus size={16} /> ดึงพนักงานเข้าเดือนนี้</button>}
          {canEdit && unpaid.length > 0 && <button className="btn btn-outline" onClick={recalcAll} title="คำนวณใหม่ตามอัตราภาษีและข้อมูลพนักงานล่าสุด"><RefreshCw size={16} /> คำนวณใหม่</button>}
          {canEdit && toPay.length > 0 && onPaySalary && <button className="btn btn-success" onClick={() => { setPayNotice(''); setPaying(true); }}><Wallet size={16} /> จ่ายเงินเดือน ({toPay.length} คนที่เลือก)</button>}
          {canDelete && onResetPeriod && (
            <button
              className="btn btn-outline"
              style={{ color: '#dc2626' }}
              disabled={rows.length === 0}
              title="ล้างรายการเงินเดือนทั้งเดือนนี้ ภาษีหัก ณ ที่จ่าย และ VJ ที่ยังไม่โพสต์"
              onClick={() => {
                if (!window.confirm(`Reset เงินเดือนเดือน ${period}?\nจะลบรายการเงินเดือนทุกคน (${rows.length} คน), หัก ณ ที่จ่ายของเดือนนี้ และ VJ ของการจ่ายเงินเดือนที่ยังไม่โพสต์`)) return;
                const err = onResetPeriod(period);
                setPayNotice(err || '');
                setUnchecked(new Set());
              }}
            ><RotateCcw size={16} /> Reset เดือนนี้</button>
          )}
        </div>
      </div>
      {payNotice && <div className="card" style={{ marginTop: 12, color: '#dc2626' }}>{payNotice}</div>}
      {paying && (
        <PaySalaryModal
          period={period}
          rows={toPay}
          accounts={accounts}
          defaultDate={payDate}
          onCancel={() => setPaying(false)}
          onConfirm={({ date, payCode }) => {
            const err = onPaySalary({ period, rows: toPay, date, payCode });
            if (err) { setPayNotice(err); return; }
            setPaying(false);
          }}
        />
      )}

      <div className="card" style={{ marginTop: 12, overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: 36 }} title="เลือกที่จะจ่ายเงินเดือน">
                <input type="checkbox" checked={allChecked} disabled={!canEdit || unpaid.length === 0} onChange={toggleAll} />
              </th>
              <th>รหัส</th>
              <th>ชื่อ-นามสกุล</th>
              <th>ประเภท</th>
              <th className="text-end">อัตรา</th>
              <th className="text-end">จำนวนวัน</th>
              <th className="text-end">รายได้อื่น (OT/โบนัส ฯลฯ)</th>
              <th className="text-end">เงินได้รวม</th>
              <th className="text-end">ประกันสังคม</th>
              <th className="text-end">ภาษีหัก ณ ที่จ่าย</th>
              <th className="text-end">หักอื่น ๆ</th>
              <th className="text-end">สุทธิ</th>
              <th>สถานะการจ่าย</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={14} className="text-center text-muted">ยังไม่มีรายการในเดือนนี้ — กด "ดึงพนักงานเข้าเดือนนี้"</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} style={r.paid ? { background: 'rgba(34,197,94,0.06)' } : undefined}>
                <td>
                  <input
                    type="checkbox"
                    checked={isChecked(r)}
                    disabled={!canEdit || !!r.paid || isDup(r)}
                    onChange={() => toggleRow(r.id)}
                    title={r.paid ? 'จ่ายแล้ว' : isDup(r) ? 'รหัสนี้จ่ายแล้วในงวดนี้ ห้ามจ่ายซ้ำ' : 'เลือกเพื่อจ่ายเงินเดือน'}
                  />
                </td>
                <td>{r.code}</td>
                <td>{r.name}</td>
                <td>{PAY_TYPES[r.payType] || '—'}</td>
                <td className="text-end">{money(r.rate)}</td>
                <td className="text-end">{r.payType === 'daily' ? numInput(r, 'days', 80) : '—'}</td>
                <td className="text-end">{numInput(r, 'otherIncome')}</td>
                <td className="text-end">{money(r.gross)}</td>
                <td className="text-end">{money(r.sso)}</td>
                <td className="text-end"><PayrollTaxCell row={r} employee={employees.find((e) => e.id === r.employeeId)} settings={settings} /></td>
                <td className="text-end">{numInput(r, 'otherDeduction')}</td>
                <td className="text-end"><b>{money(r.net)}</b></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {r.paid ? (
                    <>
                      <span className="badge badge-confirmed">จ่ายแล้ว</span>
                      <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                        เดือน: {thaiMonthLabel(r.paidMonth)}<br />วันที่: {formatDateDMY(r.paidDate)}
                      </div>
                    </>
                  ) : isDup(r) ? <span style={{ color: '#d97706', fontSize: 12 }}>รหัสนี้จ่ายแล้วในงวดนี้<br />(ห้ามจ่ายซ้ำ)</span> : <span className="text-muted">ยังไม่จ่าย</span>}
                </td>
                <td>
                  {canDelete && (
                    <button
                      className="btn btn-outline btn-sm"
                      style={{ color: '#dc2626' }}
                      disabled={!!r.paid}
                      title={r.paid ? 'จ่ายแล้ว รีเซ็ตรายแถวไม่ได้ ใช้ Reset เดือนนี้ด้านบนแทน' : 'Reset เฉพาะแถวนี้ (ลบออกจากเดือนนี้)'}
                      onClick={() => {
                        if (!window.confirm(`Reset รายการของ ${r.name} ในเดือน ${period}?`)) return;
                        removeRow(r.id);
                      }}
                    ><RotateCcw size={14} /> Reset</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={7} className="text-end"><b>รวม</b></td>
                <td className="text-end"><b>{money(tot.gross)}</b></td>
                <td className="text-end"><b>{money(tot.sso)}</b></td>
                <td className="text-end"><b>{money(tot.tax)}</b></td>
                <td className="text-end"><b>{money(tot.ded)}</b></td>
                <td className="text-end"><b>{money(tot.net)}</b></td>
                <td />
                <td />
              </tr>
            </tfoot>
          )}
        </table>
        <div className="text-muted" style={{ marginTop: 12, fontSize: 12 }}>
          ภาษีหัก ณ ที่จ่ายรายเดือนคำนวณจากภาษีประจำปีของเงินได้เดือนนี้ x 12 แล้วหาร 12 (ค่าประมาณการ) ยอดรวมปีจริงดูที่แท็บ สรุปภาษี ภ.ง.ด.91
        </div>
      </div>
    </>
  );
}

// จ่ายเงินเดือน: choose cash or a bank account, preview the VJ lines, then post to Virtual Journals.
function PaySalaryModal({ period, rows, accounts, defaultDate, onConfirm, onCancel }) {
  const bankOptions = bankAccountOptions(accounts);
  const cashCode = payrollCashCode(accounts);
  const cashOption = { code: cashCode, label: `เงินสด (${cashCode})` };
  const options = [cashOption, ...bankOptions.map((b) => ({ code: b.code, label: `${b.label} (${b.code})` }))];
  const [payCode, setPayCode] = useState(cashCode);
  const [date, setDate] = useState(defaultDate || '');
  const [error, setError] = useState('');

  let preview = null;
  let previewError = '';
  try {
    preview = buildPayrollJournalLines(rows, payCode, accounts);
  } catch (e) {
    previewError = e.message;
  }

  const confirm = () => {
    if (!date) return setError('กรุณาระบุวันที่จ่ายเงิน');
    if (!preview) return;
    setError('');
    onConfirm({ date, payCode });
  };

  const overlay = {
    position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
  };

  return (
    <div style={overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="card" style={{ width: 'min(760px, 100%)', maxHeight: '90vh', overflowY: 'auto', display: 'grid', gap: 12 }}>
        <div className="card-header">
          <span className="card-title">จ่ายเงินเดือน งวด {period}</span>
          <span className="text-muted" style={{ fontSize: 13 }}>จำนวน {rows.length} คน · จะบันทึกเป็น VJ รอการโพสต์</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 12 }}>
          <div>
            <label>จ่ายด้วยบัญชี</label>
            <select value={payCode} onChange={(e) => setPayCode(e.target.value)} style={{ width: '100%' }}>
              {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label>วันที่จ่ายเงิน</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: '100%' }} />
          </div>
        </div>

        {preview && (
          <table className="table">
            <thead>
              <tr>
                <th>บัญชี</th>
                <th className="text-end">เดบิต (Dr)</th>
                <th className="text-end">เครดิต (Cr)</th>
              </tr>
            </thead>
            <tbody>
              {preview.lines.map((l) => (
                <tr key={l.code}>
                  <td style={{ paddingLeft: l.debit ? 0 : 24 }}>{l.code} · {l.name}</td>
                  <td className="text-end">{l.debit ? money(l.debit) : ''}</td>
                  <td className="text-end">{l.credit ? money(l.credit) : ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="text-end"><b>รวม</b></td>
                <td className="text-end"><b>{money(preview.lines.reduce((s, l) => s + l.debit, 0))}</b></td>
                <td className="text-end"><b>{money(preview.lines.reduce((s, l) => s + l.credit, 0))}</b></td>
              </tr>
            </tfoot>
          </table>
        )}
        {preview && (
          <div className="text-muted" style={{ fontSize: 12 }}>
            เงินได้รวม {money(preview.totals.gross)} · ประกันสังคม {money(preview.totals.sso)} · ภาษีหัก ณ ที่จ่าย {money(preview.totals.wht)}
            {preview.totals.other > 0 && <> · หักอื่น ๆ {money(preview.totals.other)}</>} · สุทธิจ่าย {money(preview.totals.net)}
          </div>
        )}
        {(error || previewError) && <div style={{ color: '#dc2626', fontSize: 13 }}>{error || previewError}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}>ยกเลิก</button>
          <button className="btn btn-success" onClick={confirm} disabled={!preview}><Wallet size={16} /> ยืนยันจ่ายเงินเดือน</button>
        </div>
      </div>
    </div>
  );
}

// Withholding tax cell. Hovering shows how this month's tax was calculated for this employee.
function PayrollTaxCell({ row: r, employee, settings }) {
  const [pos, setPos] = useState(null);
  const bd = monthlyWithholdingBreakdown(employee || {}, settings, r.gross, r.sso);
  const tax = Number(r.taxWithheld) || 0;
  const mismatch = Math.abs(bd.monthlyTax - tax) > 0.005;
  const line = (label, value, strong = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: strong ? 700 : 400 }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );

  const show = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPos({ top: rect.top, right: window.innerWidth - rect.right });
  };

  return (
    <span onMouseEnter={show} onMouseLeave={() => setPos(null)} style={{ cursor: 'help', borderBottom: '1px dotted #94a3b8' }}>
      {money(tax)}
      {pos && (
        <div
          style={{
            position: 'fixed',
            top: Math.max(8, pos.top - 8),
            right: Math.max(8, pos.right),
            transform: 'translateY(-100%)',
            zIndex: 1000,
            width: 340,
            textAlign: 'left',
            background: '#fff',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
            padding: 12,
            fontSize: 13,
            lineHeight: 1.5,
            pointerEvents: 'none',
            whiteSpace: 'normal',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>การคำนวณภาษีหัก ณ ที่จ่ายรายเดือน</div>
          <div><b>{r.name || '—'}</b> ({r.code || '—'})</div>
          <hr style={{ margin: '8px 0', border: 0, borderTop: '1px solid #e2e8f0' }} />
          <div style={{ fontWeight: 600 }}>1) ประมาณการทั้งปี (เดือนนี้ × 12)</div>
          {line('เงินได้ทั้งปี', `${money(r.gross)} × 12 = ${money(bd.annualIncome)}`)}
          {line('ประกันสังคมทั้งปี', `${money(r.sso)} × 12 = ${money(bd.annualSso)}`)}
          <div style={{ fontWeight: 600, marginTop: 6 }}>2) หักค่าใช้จ่ายและลดหย่อน</div>
          {line(`ค่าใช้จ่ายเหมา (${bd.expenseRate}%, สูงสุด ${money(bd.expenseMax)})`, `- ${money(bd.expense)}`)}
          {line('ค่าลดหย่อนส่วนตัว/คู่สมรส/บุตร/บิดามารดา', `- ${money(bd.allowance)}`)}
          {line('ประกันสังคม', `- ${money(bd.sso)}`)}
          {line('ลดหย่อนอื่น ๆ', `- ${money(bd.other)}`)}
          {line('เงินได้สุทธิ (ประมาณการ)', money(bd.taxable), true)}
          <div style={{ fontWeight: 600, marginTop: 6 }}>3) ภาษีขั้นบันได</div>
          {bd.bands.length === 0 && <div className="text-muted">ไม่มีเงินได้สุทธิ</div>}
          {bd.bands.map((b, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12 }}>
              <span>{money(b.from)} – {b.to == null ? 'ขึ้นไป' : money(b.to)} ({b.rate}%)</span>
              <span>{money(b.amount)} → {money(b.tax)}</span>
            </div>
          ))}
          <div style={{ marginTop: 6, padding: '6px 8px', background: '#f1f5f9', borderRadius: 6 }}>
            {line('ภาษีทั้งปี', money(bd.annualTax))}
            {line('÷ 12 = ภาษีหัก ณ ที่จ่ายเดือนนี้', money(bd.monthlyTax), true)}
          </div>
          {mismatch && (
            <div style={{ marginTop: 6, color: '#b45309' }}>
              ⚠ ยอดที่บันทึกไม่ตรงกับการคำนวณ (กดคำนวณใหม่เพื่ออัปเดต)
            </div>
          )}
          <div className="text-muted" style={{ marginTop: 6, fontSize: 11 }}>* ค่าประมาณการ ตรวจสอบกับยอดจริงสิ้นปี</div>
        </div>
      )}
    </span>
  );
}

function AnnualTax({ employees, runs, settings, year, setYear }) {
  const rows = annualSummaryRows(employees, runs, year, settings);
  const sum = (k) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

  return (
    <>
      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label>ปีภาษี (ค.ศ.)
          <input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} style={{ marginLeft: 8, width: 100 }} />
        </label>
        <span className="text-muted" style={{ fontSize: 12 }}>
          ใช้ข้อมูลเงินเดือนที่บันทึกในปีนี้ เพื่อใช้กรอกแบบ ภ.ง.ด.91 (ภาษีเงินได้บุคคลธรรมดาประจำปี) ของพนักงานแต่ละคน
        </span>
      </div>
      <div className="card" style={{ marginTop: 12, overflowX: 'auto' }}>
        <table className="table">
          <thead>
            <tr>
              <th>รหัส</th>
              <th>ชื่อ-นามสกุล</th>
              <th className="text-end">จำนวนเดือน</th>
              <th className="text-end">เงินได้รวม</th>
              <th className="text-end">ค่าใช้จ่ายเหมา</th>
              <th className="text-end">ค่าลดหย่อน (ส่วนตัว/คู่สมรส/บุตร/บิดามารดา)</th>
              <th className="text-end">ประกันสังคม</th>
              <th className="text-end">ลดหย่อนอื่น ๆ</th>
              <th className="text-end">เงินได้สุทธิ</th>
              <th className="text-end">ภาษีตามอัตรา</th>
              <th className="text-end">ภาษีที่หักไว้แล้ว</th>
              <th className="text-end">ภาษีที่ต้องชำระเพิ่ม/(คืน)</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={12} className="text-center text-muted">ยังไม่มีข้อมูลเงินเดือนในปี {year}</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.code}</td>
                <td>{r.name}</td>
                <td className="text-end">{r.months}</td>
                <td className="text-end">{money(r.income)}</td>
                <td className="text-end">{money(r.expense)}</td>
                <td className="text-end">{money(r.allowance)}</td>
                <td className="text-end">{money(r.sso)}</td>
                <td className="text-end">{money(r.other)}</td>
                <td className="text-end">{money(r.taxable)}</td>
                <td className="text-end">{money(r.tax)}</td>
                <td className="text-end">{money(r.withheld)}</td>
                <td className="text-end" style={{ color: r.due < 0 ? '#16a34a' : undefined }}><b>{money(r.due)}</b></td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={3} className="text-end"><b>รวม</b></td>
                <td className="text-end"><b>{money(sum('income'))}</b></td>
                <td className="text-end"><b>{money(sum('expense'))}</b></td>
                <td className="text-end"><b>{money(sum('allowance'))}</b></td>
                <td className="text-end"><b>{money(sum('sso'))}</b></td>
                <td className="text-end"><b>{money(sum('other'))}</b></td>
                <td className="text-end"><b>{money(sum('taxable'))}</b></td>
                <td className="text-end"><b>{money(sum('tax'))}</b></td>
                <td className="text-end"><b>{money(sum('withheld'))}</b></td>
                <td className="text-end"><b>{money(sum('due'))}</b></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
