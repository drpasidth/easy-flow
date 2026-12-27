import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { normalizeProductionSettings, OVERHEAD_METHODS } from '../utils/productionCost';

// Production Costing > Overhead Settings: the working-hour basis for labour rates and the overhead formula.
export default function ProductionOverheadSettings({ settings, onChange, canEdit = true }) {
  const current = normalizeProductionSettings(settings);
  const [form, setForm] = useState({ ...current, overheadRate: String(current.overheadRate), hoursPerDay: String(current.hoursPerDay), daysPerMonth: String(current.daysPerMonth) });
  const [msg, setMsg] = useState('');
  const set = (patch) => { setMsg(''); setForm((f) => ({ ...f, ...patch })); };

  const save = () => {
    const next = normalizeProductionSettings({
      hoursPerDay: Number(form.hoursPerDay),
      daysPerMonth: Number(form.daysPerMonth),
      overheadMethod: form.overheadMethod,
      overheadRate: Number(form.overheadRate),
    });
    onChange(next);
    setMsg('บันทึกการตั้งค่าแล้ว');
  };

  const isValue = form.overheadMethod === 'value';
  const hpd = Number(form.hoursPerDay) || current.hoursPerDay;
  const rate = Number(form.overheadRate) || 0;
  const example = isValue ? 10000 : 10;

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Overhead Settings (ตั้งค่า Overhead)</div>
      </div>

      <div className="card" style={{ maxWidth: 640, display: 'grid', gap: 16 }}>
        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>ค่าแรงต่อชั่วโมง (Labour rate)</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label>ชั่วโมงทำงานต่อวัน</label>
              <input type="number" min="0" step="0.5" disabled={!canEdit} value={form.hoursPerDay} onChange={(e) => set({ hoursPerDay: e.target.value })} />
              <div className="text-muted" style={{ fontSize: 12 }}>ค่าแรงรายวัน ÷ ชั่วโมงนี้ = ค่าแรงต่อ ชม.</div>
            </div>
            <div>
              <label>วันทำงานต่อเดือน</label>
              <input type="number" min="0" step="1" disabled={!canEdit} value={form.daysPerMonth} onChange={(e) => set({ daysPerMonth: e.target.value })} />
              <div className="text-muted" style={{ fontSize: 12 }}>ใช้กับพนักงานรายเดือน: เงินเดือน ÷ (วัน × ชม.)</div>
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>สูตรคำนวณ Overhead</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label>คำนวณจาก</label>
              <select disabled={!canEdit} value={form.overheadMethod} onChange={(e) => set({ overheadMethod: e.target.value })}>
                {Object.entries(OVERHEAD_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label>{isValue ? 'อัตรา (% ของมูลค่าสินค้าที่ผลิต)' : 'อัตรา (บาท ต่อ ชั่วโมงการผลิต)'}</label>
              <input type="number" min="0" step="0.01" disabled={!canEdit} value={form.overheadRate} onChange={(e) => set({ overheadRate: e.target.value })} />
            </div>
          </div>
          <div className="text-muted" style={{ fontSize: 13, marginTop: 8 }}>
            {isValue
              ? `Overhead = มูลค่าสินค้าที่ผลิต (จำนวนที่ผลิตได้ × ราคาสินค้า) × ${rate}%  (เช่น มูลค่าสินค้า ${example.toLocaleString()} บาท → Overhead ${(example * rate / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} บาท)`
              : `Overhead = ชั่วโมงการผลิตรวมของล็อต × ${rate} บาท/ชม.  (เช่น ${example} ชม. → Overhead ${(example * rate).toLocaleString(undefined, { maximumFractionDigits: 2 })} บาท)`}
          </div>
          <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>
            ชั่วโมงการผลิตรวม = ผลรวมชั่วโมงทำงานของพนักงานในล็อต · ค่าแรงต่อ ชม. ปัจจุบันตามการตั้งค่า: {hpd} ชม./วัน
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {canEdit && <button className="btn btn-success" onClick={save}><Save size={16} /> Save</button>}
          {msg && <span style={{ color: '#16a34a', fontSize: 13 }}>{msg}</span>}
        </div>
      </div>
    </div>
  );
}
