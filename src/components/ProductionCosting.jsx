import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Save, ArrowLeft } from 'lucide-react';
import { lotTotals, validateLot, normalizeLots, lotsSummary, normalizeProductionSettings, employeeHourlyRate, OVERHEAD_METHODS, LOT_STATUS } from '../utils/productionCost';
import UnitSelect from './UnitSelect';

// Production Costing (ต้นทุนการผลิต): one record per production lot.
//  - Product: dropdown from the product list (รายการสินค้า).
//  - Materials: read automatically from stock issued into this lot (Stock Issue / Receive > Issue > Production Lot).
//  - Labour: employee dropdown (Payroll); hourly rate is computed from the employee's pay (Overhead Settings).
//  - Overhead: formula from Overhead Settings (labour hours or product value), plus optional extra lines.
// Data is stored in the tenant database as `productionLots`.

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const blankLot = () => ({
  id: null, no: '', productId: '', productName: '', unit: '', startDate: todayISO(), endDate: '',
  status: 'open', outputQty: '', note: '', manualMaterials: [], labour: [], overheadExtra: [],
});
const blankManualMaterial = () => ({ id: uid(), productId: '', qty: '', unitCost: '' });
const blankLabour = () => ({ id: uid(), employeeId: '', name: '', hours: '' });
const blankOverheadExtra = () => ({ id: uid(), name: '', amount: '' });
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000,
  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
};
const modalBoxStyle = { width: 520, maxWidth: '100%', padding: 20 };

const inputStyle = { width: '100%' };
const numInput = { width: '100%', textAlign: 'right' };

export default function ProductionCosting({
  lots = [], onChange, products = [], productUnits, employees = [], movements = [], settings,
  canCreate = true, canEdit = true, canDelete = true,
}) {
  const list = normalizeLots(lots);
  const s = normalizeProductionSettings(settings);
  const ctx = { movements, employees, products, settings: s };
  const [form, setForm] = useState(null); // lot being edited (new lot has id null)
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [ohModal, setOhModal] = useState(null); // { hours } when the overhead calc popup is open

  const activeEmployees = employees.filter((e) => e && e.active !== false);

  const open = (lot) => {
    setError('');
    setForm(lot ? { ...JSON.parse(JSON.stringify(lot)), manualMaterials: lot.manualMaterials || [] } : blankLot());
  };
  const close = () => { setForm(null); setError(''); setOhModal(null); };

  const totals = useMemo(() => (form ? lotTotals(form, ctx) : null), [form, movements, employees, products, s.hoursPerDay, s.daysPerMonth, s.overheadMethod, s.overheadRate]);
  const summary = useMemo(() => lotsSummary(list, ctx), [list, movements, employees, products, s.hoursPerDay, s.daysPerMonth, s.overheadMethod, s.overheadRate]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const updateRow = (section, id, patch) =>
    setForm((f) => ({ ...f, [section]: (f[section] || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const addRow = (section, make) => setForm((f) => ({ ...f, [section]: [...(f[section] || []), make()] }));
  const removeRow = (section, id) => setForm((f) => ({ ...f, [section]: (f[section] || []).filter((r) => r.id !== id) }));

  const pickProduct = (productId) => {
    const p = products.find((x) => String(x.id) === String(productId));
    setForm((f) => ({ ...f, productId: p ? p.id : '', productName: p?.name || '', unit: p?.unit || '' }));
  };

  const pickMaterial = (id, productId) => {
    const p = products.find((x) => String(x.id) === String(productId));
    // Pull the product's cost (ราคาทุน) into the unit cost; it stays editable on the row.
    updateRow('manualMaterials', id, { productId: p ? p.id : '', productName: p?.name || '', unit: p?.unit || '', unitCost: p ? String(Number(p.cost) || 0) : '' });
  };

  const pickEmployee = (id, employeeId) => {
    const e = employees.find((x) => String(x.id) === String(employeeId));
    updateRow('labour', id, { employeeId: e ? e.id : '', name: e?.name || '' });
  };

  const save = () => {
    const err = validateLot(form, list, form.id);
    if (err) return setError(err);
    const rec = { ...form, no: form.no.trim(), outputQty: form.outputQty === '' ? '' : Number(form.outputQty) };
    if (form.id == null) {
      rec.id = uid();
      onChange([rec, ...list]);
    } else {
      onChange(list.map((l) => (l.id === form.id ? rec : l)));
    }
    close();
  };

  const remove = (lot) => {
    if (!window.confirm(`ลบล็อตการผลิต ${lot.no}?`)) return;
    onChange(list.filter((l) => l.id !== lot.id));
  };

  // ---------- List view ----------
  if (!form) {
    const q = filter.trim().toLowerCase();
    const rows = list
      .filter((l) => !q || `${l.no} ${l.productName}`.toLowerCase().includes(q))
      .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
    return (
      <div className="page">
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="page-title">Production Costing (ต้นทุนการผลิตตามล็อต)</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input placeholder="ค้นหา เลขล็อต / สินค้า" value={filter} onChange={(e) => setFilter(e.target.value)} />
            {canCreate && <button className="btn btn-primary" onClick={() => open(null)}><Plus size={16} /> New Lot</button>}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 14 }}>
          <div>จำนวนล็อต: <b>{summary.count}</b></div>
          <div>ต้นทุนรวมทุกล็อต: <b>{money(summary.total)}</b></div>
          <div>จำนวนที่ผลิตได้รวม: <b>{money(summary.outputQty)}</b></div>
        </div>

        <div className="card">
          {rows.length === 0 ? (
            <div className="text-muted">ยังไม่มีล็อตการผลิต กด “New Lot” เพื่อเริ่มบันทึกต้นทุน</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>เลขล็อต (Lot No.)</th>
                  <th>สินค้า (Product)</th>
                  <th>วันที่เริ่ม</th>
                  <th>สถานะ</th>
                  <th className="text-end">ผลิตได้</th>
                  <th className="text-end">ต้นทุนรวม</th>
                  <th className="text-end">ต้นทุนต่อหน่วย</th>
                  <th className="text-end">มูลค่าขายต่อหน่วย</th>
                  <th className="text-end">มูลค่ารวม (ขาย)</th>
                  <th className="text-end">กำไรต่อหน่วย</th>
                  <th style={{ width: 100 }} />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const t = lotTotals(l, ctx);
                  return (
                    <tr key={l.id}>
                      <td>{l.no}</td>
                      <td>{l.productName}</td>
                      <td>{l.startDate}</td>
                      <td>{LOT_STATUS[l.status] || l.status}</td>
                      <td className="text-end">{money(t.qty)} {l.unit}</td>
                      <td className="text-end">{money(t.total)}</td>
                      <td className="text-end">{money(t.costPerUnit)}</td>
                      <td className="text-end">{money(t.unitPrice)}</td>
                      <td className="text-end">{money(t.saleValue)}</td>
                      <td className="text-end" style={{ color: t.profitPerUnit < 0 ? '#dc2626' : undefined }}>{money(t.profitPerUnit)}</td>
                      <td style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        {canEdit && <button className="btn btn-outline btn-sm" onClick={() => open(l)} title="Edit"><Pencil size={14} /></button>}
                        {canDelete && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => remove(l)} title="Delete"><Trash2 size={14} /></button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // ---------- Form view ----------
  const readOnly = form.id == null ? !canCreate : !canEdit;
  const isClosed = form.status === 'closed';
  const locked = readOnly || isClosed;
  const isNew = form.id == null;
  const hasEmployeeOption = (id) => activeEmployees.some((e) => e.id === id);

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="page-title">{isNew ? 'New Production Lot' : `Lot ${form.no}`}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={close}><ArrowLeft size={16} /> Back</button>
          {!locked && <button className="btn btn-success" onClick={save}><Save size={16} /> Save</button>}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <div>
          <label>เลขที่ล็อต (Lot No.) *</label>
          <input style={inputStyle} disabled={locked || !isNew} value={form.no} onChange={(e) => setField('no', e.target.value)} placeholder="เช่น LOT-2026-001" />
          {!isNew && <div className="text-muted" style={{ fontSize: 12 }}>เปลี่ยนเลขล็อตไม่ได้ (ใช้เชื่อมกับการเบิกสินค้า)</div>}
        </div>
        <div>
          <label>สินค้าที่ผลิต (Product) *</label>
          <select style={inputStyle} disabled={locked} value={form.productId || ''} onChange={(e) => pickProduct(e.target.value)}>
            <option value="">-- เลือกสินค้า --</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} · ` : ''}{p.name}</option>)}
          </select>
        </div>
        <div>
          <label>วันที่เริ่มผลิต *</label>
          <input type="date" style={inputStyle} disabled={locked} value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
        </div>
        <div>
          <label>วันที่เสร็จ</label>
          <input type="date" style={inputStyle} disabled={locked} value={form.endDate} onChange={(e) => setField('endDate', e.target.value)} />
        </div>
        <div>
          <label>จำนวนที่ผลิตได้</label>
          <input type="number" min="0" style={numInput} disabled={locked} value={form.outputQty} onChange={(e) => setField('outputQty', e.target.value)} />
        </div>
        <div>
          <label>หน่วย</label>
          <UnitSelect style={inputStyle} disabled={locked} value={form.unit || ''} units={productUnits} onChange={(v) => setField('unit', v)} />
        </div>
        <div>
          <label>สถานะ</label>
          <select style={inputStyle} disabled={readOnly} value={form.status} onChange={(e) => setField('status', e.target.value)}>
            {Object.entries(LOT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>หมายเหตุ</label>
          <input style={inputStyle} disabled={locked} value={form.note} onChange={(e) => setField('note', e.target.value)} />
        </div>
      </div>

      {error && <div className="card" style={{ marginBottom: 12, color: '#dc2626', fontSize: 13 }}>{error}</div>}
      {isClosed && <div className="text-muted" style={{ marginBottom: 12, fontSize: 13 }}>ล็อตนี้ปิดแล้ว แก้ไขไม่ได้ (เปลี่ยนสถานะเป็นกำลังผลิตเพื่อแก้ไข)</div>}

      {/* 1. Materials: read from stock issues */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <div style={{ fontWeight: 600 }}>1. วัตถุดิบ (Raw Materials)</div>
          {!locked && <button className="btn btn-outline btn-sm" onClick={() => addRow('manualMaterials', blankManualMaterial)}><Plus size={14} /> เพิ่มวัตถุดิบ</button>}
        </div>
        <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>
          ดึงอัตโนมัติจากการเบิกสินค้า: ไปที่ Stock Issue / Receive › Issue แล้วเลือก Production Lot นี้ก่อนเบิก
          · หรือกด “เพิ่มวัตถุดิบ” เพื่อกรอกเองแบบ manual
        </div>
        {isNew && (
          <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>การเบิกสินค้าเข้าล็อตนี้ทำได้หลังบันทึกล็อตแล้วเท่านั้น</div>
        )}
        {totals.mats.length === 0 && totals.manualMats.length === 0 ? (
          <div className="text-muted" style={{ fontSize: 13 }}>ยังไม่มีวัตถุดิบในล็อตนี้</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 110 }}>ที่มา</th>
                <th>วัตถุดิบ (Material)</th>
                <th className="text-end" style={{ width: 130 }}>จำนวน</th>
                <th className="text-end" style={{ width: 140 }}>ต้นทุนต่อหน่วย</th>
                <th className="text-end" style={{ width: 130 }}>รวม</th>
                <th style={{ width: 40 }} />
              </tr>
            </thead>
            <tbody>
              {totals.mats.map((m) => (
                <tr key={`auto-${m.id}`}>
                  <td><span className="text-muted" style={{ fontSize: 12 }}>เบิกสินค้า {m.date}</span></td>
                  <td>{m.productCode ? `${m.productCode} · ` : ''}{m.productName}</td>
                  <td className="text-end">{money(m.qty)} {m.unit}</td>
                  <td className="text-end">{money(m.unitCost)}</td>
                  <td className="text-end">{money(m.amount)}</td>
                  <td />
                </tr>
              ))}
              {(form.manualMaterials || []).map((m) => {
                const row = totals.manualMats.find((r) => r.id === m.id) || { amount: 0, unit: '' };
                return (
                  <tr key={`manual-${m.id}`}>
                    <td><span style={{ fontSize: 12, color: '#2563eb' }}>กรอกเอง</span></td>
                    <td>
                      <select style={inputStyle} disabled={locked} value={m.productId || ''} onChange={(e) => pickMaterial(m.id, e.target.value)}>
                        <option value="">-- เลือกวัตถุดิบ --</option>
                        {products.map((p) => <option key={p.id} value={p.id}>{p.code ? `${p.code} · ` : ''}{p.name}</option>)}
                      </select>
                    </td>
                    <td><input type="number" min="0" step="any" style={numInput} disabled={locked} value={m.qty} onChange={(e) => updateRow('manualMaterials', m.id, { qty: e.target.value })} /></td>
                    <td><input type="number" min="0" step="any" style={numInput} disabled={locked} value={m.unitCost} onChange={(e) => updateRow('manualMaterials', m.id, { unitCost: e.target.value })} /></td>
                    <td className="text-end">{money(row.amount)}</td>
                    <td>
                      {!locked && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeRow('manualMaterials', m.id)} title="Remove"><Trash2 size={14} /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 2. Labour */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ fontWeight: 600 }}>2. ค่าแรงทางตรง (Direct Labour)</div>
          {!locked && <button className="btn btn-outline btn-sm" onClick={() => addRow('labour', blankLabour)}><Plus size={14} /> เพิ่มพนักงาน</button>}
        </div>
        <div className="text-muted" style={{ fontSize: 12, marginBottom: 8 }}>
          ค่าแรงต่อชั่วโมง = ค่าจ้างรายวัน ÷ {s.hoursPerDay} ชม. (ตั้งค่าได้ที่ Overhead Settings) · ข้อมูลพนักงานจาก Payroll
        </div>
        {totals.labourRows.length === 0 ? (
          <div className="text-muted" style={{ fontSize: 13 }}>ยังไม่มีรายการค่าแรง</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>ชื่อพนักงาน</th>
                <th className="text-end" style={{ width: 110 }}>ชั่วโมงทำงาน</th>
                <th className="text-end" style={{ width: 140 }}>ค่าแรงต่อ ชม. (อัตโนมัติ)</th>
                <th className="text-end" style={{ width: 130 }}>รวม</th>
                <th style={{ width: 40 }} />
              </tr>
            </thead>
            <tbody>
              {totals.labourRows.map((l) => {
                const emp = employees.find((e) => e.id === l.employeeId);
                return (
                  <tr key={l.id}>
                    <td>
                      <select style={inputStyle} disabled={locked} value={l.employeeId || ''} onChange={(e) => pickEmployee(l.id, e.target.value)}>
                        <option value="">-- เลือกพนักงาน --</option>
                        {activeEmployees.map((e) => <option key={e.id} value={e.id}>{e.code ? `${e.code} · ` : ''}{e.name}</option>)}
                        {l.employeeId && !hasEmployeeOption(l.employeeId) && <option value={l.employeeId}>{l.name || l.employeeId}</option>}
                      </select>
                      {emp && employeeHourlyRate(emp, s) === 0 && <div style={{ color: '#dc2626', fontSize: 12 }}>พนักงานนี้ยังไม่มีค่าจ้างใน Payroll</div>}
                    </td>
                    <td><input type="number" min="0" step="0.5" style={numInput} disabled={locked} value={l.hours} onChange={(e) => updateRow('labour', l.id, { hours: e.target.value })} /></td>
                    <td className="text-end">{money(l.rate)}</td>
                    <td className="text-end">{money(l.amount)}</td>
                    <td>
                      {!locked && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeRow('labour', l.id)} title="Remove"><Trash2 size={14} /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 3. Overhead */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ fontWeight: 600 }}>3. ค่าใช้จ่ายการผลิต (Overhead)</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {!locked && <button className="btn btn-primary btn-sm" onClick={() => setOhModal({ hours: totals.hours ? String(totals.hours) : '' })}><Plus size={14} /> คำนวณ Overhead</button>}
            {!locked && <button className="btn btn-outline btn-sm" onClick={() => addRow('overheadExtra', blankOverheadExtra)}><Plus size={14} /> เพิ่มเอง</button>}
          </div>
        </div>
        <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>
          วิธีคำนวณ: {OVERHEAD_METHODS[s.overheadMethod]} · อัตรา {money(s.overheadRate)}{s.overheadMethod === 'value' ? ' %' : ' บาท/ชม.'}
          {' '}(ตั้งค่าได้ที่ Overhead Settings) · กด “คำนวณ Overhead” เพื่อคำนวณและเพิ่มลงรายการด้านล่าง
        </div>
        {(form.overheadExtra || []).length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>รายการค่าใช้จ่ายอื่น</th>
                <th className="text-end" style={{ width: 150 }}>จำนวนเงิน</th>
                <th style={{ width: 40 }} />
              </tr>
            </thead>
            <tbody>
              {(form.overheadExtra || []).map((o) => (
                <tr key={o.id}>
                  <td><input style={inputStyle} disabled={locked} placeholder="เช่น ค่าเช่าเครื่องจักร" value={o.name} onChange={(e) => updateRow('overheadExtra', o.id, { name: e.target.value })} /></td>
                  <td><input type="number" min="0" style={numInput} disabled={locked} value={o.amount} onChange={(e) => updateRow('overheadExtra', o.id, { amount: e.target.value })} /></td>
                  <td>{!locked && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => removeRow('overheadExtra', o.id)} title="Remove"><Trash2 size={14} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>

      {ohModal && (() => {
        const rate = s.overheadRate;
        const isValue = s.overheadMethod === 'value';
        const product = products.find((p) => String(p.id) === String(form.productId));
        const hours = Number(ohModal.hours) || 0;
        const amount = isValue ? r2(totals.productValue * rate / 100) : r2(hours * rate);
        const canConfirm = isValue ? !!product && totals.qty > 0 && amount > 0 : hours > 0 && amount > 0;
        const confirm = () => {
          const name = isValue
            ? `Overhead จากมูลค่าสินค้า ${product.name} (${money(totals.qty)} ${form.unit || ''} × ${money(product.price)} × ${money(rate)}%)`
            : `Overhead ตามชั่วโมงผลิต (${money(hours)} ชม. × ${money(rate)} บาท/ชม.)`;
          addRow('overheadExtra', () => ({ id: uid(), name, amount }));
          setOhModal(null);
        };
        return (
          <div style={overlayStyle} onClick={() => setOhModal(null)}>
            <div className="card" style={modalBoxStyle} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 12 }}>
                {isValue ? 'คำนวณ Overhead ตามมูลค่าสินค้าที่ผลิต' : 'คำนวณ Overhead ตามชั่วโมงผลิต'}
              </div>

              {isValue ? (
                <table className="table">
                  <tbody>
                    <tr><td>สินค้าที่ผลิต</td><td className="text-end">{product ? `${product.code ? product.code + ' · ' : ''}${product.name}` : <span style={{ color: '#dc2626' }}>ยังไม่ได้เลือกสินค้า</span>}</td></tr>
                    <tr><td>จำนวนที่ผลิตได้</td><td className="text-end">{money(totals.qty)} {form.unit}</td></tr>
                    <tr><td>ราคาขาย (ต่อหน่วย)</td><td className="text-end">{money(product?.price)}</td></tr>
                    <tr><td>มูลค่าสินค้าที่ผลิต</td><td className="text-end">{money(totals.productValue)}</td></tr>
                    <tr><td>อัตรา Overhead</td><td className="text-end">{money(rate)} %</td></tr>
                    <tr style={{ fontWeight: 700 }}><td>มูลค่าการคำนวณค่า Overhead</td><td className="text-end">{money(amount)}</td></tr>
                  </tbody>
                </table>
              ) : (
                <>
                  <div style={{ marginBottom: 12 }}>
                    <label>จำนวนชั่วโมงผลิต (ชม.) *</label>
                    <input type="number" min="0" step="0.5" style={numInput} autoFocus value={ohModal.hours}
                      onChange={(e) => setOhModal({ hours: e.target.value })} />
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>ค่าเริ่มต้นคือชั่วโมงค่าแรงรวมของล็อตนี้ ({money(totals.hours)} ชม.)</div>
                  </div>
                  <table className="table">
                    <tbody>
                      <tr><td>อัตรา Overhead</td><td className="text-end">{money(rate)} บาท/ชม.</td></tr>
                      <tr style={{ fontWeight: 700 }}><td>มูลค่าการคำนวณค่า Overhead</td><td className="text-end">{money(amount)}</td></tr>
                    </tbody>
                  </table>
                </>
              )}

              {isValue && !product && (
                <div className="text-muted" style={{ fontSize: 13, marginTop: 8 }}>กรุณาเลือกสินค้าที่ผลิต และกรอกจำนวนที่ผลิตได้ก่อน</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button className="btn btn-outline" onClick={() => setOhModal(null)}>ยกเลิก</button>
                <button className="btn btn-success" disabled={!canConfirm} onClick={confirm}>ยืนยัน</button>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="card" style={{ maxWidth: 420, marginLeft: 'auto' }}>
        <div style={{ fontWeight: 600, marginBottom: 8 }}>สรุปต้นทุนล็อต (Cost Summary)</div>
        <table className="table">
          <tbody>
            <tr><td>วัตถุดิบ (Materials)</td><td className="text-end">{money(totals.materials)}</td></tr>
            <tr><td>ค่าแรง (Labour)</td><td className="text-end">{money(totals.labour)}</td></tr>
            <tr><td>ค่าใช้จ่ายการผลิต (Overhead)</td><td className="text-end">{money(totals.overhead)}</td></tr>
            <tr style={{ fontWeight: 700 }}><td>ต้นทุนรวม (Total Cost)</td><td className="text-end">{money(totals.total)}</td></tr>
            <tr><td>จำนวนที่ผลิตได้</td><td className="text-end">{money(totals.qty)} {form.unit}</td></tr>
            <tr style={{ fontWeight: 700 }}><td>ต้นทุนต่อหน่วย (Cost per Unit)</td><td className="text-end">{money(totals.costPerUnit)}</td></tr>
            <tr><td>ราคาขายต่อหน่วย (Sale Price per Unit)</td><td className="text-end">{money(totals.unitPrice)}</td></tr>
            <tr><td>มูลค่าขายรวม (Sale Value)</td><td className="text-end">{money(totals.saleValue)}</td></tr>
            <tr style={{ fontWeight: 700, color: totals.profitPerUnit < 0 ? '#dc2626' : undefined }}><td>กำไรต่อหน่วย (Profit per Unit)</td><td className="text-end">{money(totals.profitPerUnit)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
