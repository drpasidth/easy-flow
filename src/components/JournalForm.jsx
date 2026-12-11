import React, { useMemo, useState } from 'react';

const todayIso = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const emptyLine = () => ({ code: '', debit: '', credit: '' });

// Short posting guide. Each line: [activity, debit side, credit side].
const GUIDE = [
  ['จ่ายเงินสดค่าใช้จ่าย', 'ค่าใช้จ่าย', 'เงินสด'],
  ['โอนจ่ายค่าใช้จ่ายจากธนาคาร', 'ค่าใช้จ่าย', 'เงินฝากธนาคาร'],
  ['เงินสดออกไปฝากธนาคาร', 'เงินฝากธนาคาร', 'เงินสด'],
  ['ซื้อทรัพย์สินเป็นเงินสด', 'ทรัพย์สิน', 'เงินสด'],
  ['ซื้อสินค้าเป็นเงินสด', 'สินค้าคงเหลือ', 'เงินสด'],
  ['ซื้อสินค้าเชื่อ', 'สินค้าคงเหลือ', 'เจ้าหนี้การค้า'],
  ['ขายสินค้าเป็นเงินสด', 'เงินสด', 'รายได้จากการขาย'],
  ['ตัดค่าเสื่อมราคาประจำเดือน', 'ค่าเสื่อมราคา (ค่าใช้จ่าย)', 'ค่าเสื่อมราคาสะสม'],
  ['ตั้งค่าใช้จ่ายค้างจ่าย', 'ค่าใช้จ่าย', 'ค่าใช้จ่ายค้างจ่าย'],
  ['จ่ายค่าจ้างหัก ณ ที่จ่าย', 'ค่าใช้จ่าย (เต็มจำนวน)', 'เงินฝากธนาคาร (จ่ายจริง) + ภาษีหัก ณ ที่จ่ายค้างจ่าย'],
  ['ลูกค้าชำระหนี้', 'เงินฝากธนาคาร', 'ลูกหนี้การค้า'],
  ['จ่ายชำระหนี้เจ้าหนี้การค้า', 'เจ้าหนี้การค้า', 'เงินฝากธนาคาร'],
];

export default function JournalForm({ accounts, onSave, onCancel, virtualEnabled }) {
  const [date, setDate] = useState(todayIso());
  const [ref, setRef] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([emptyLine(), emptyLine()]);
  const [error, setError] = useState('');

  const postable = useMemo(
    () => accounts.filter((a) => a.postable !== false && !a.header),
    [accounts],
  );

  const updateLine = (index, field, value) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)));
  };
  const addLine = () => setLines((prev) => [...prev, emptyLine()]);
  const removeLine = (index) => {
    setLines((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));
  };

  const totalDr = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCr = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const balanced = totalDr > 0 && Math.abs(totalDr - totalCr) < 0.005;

  const save = () => {
    setError('');
    if (!date) return setError('กรุณาระบุวันที่ (Date is required)');
    if (!description.trim()) return setError('กรุณาระบุคำอธิบายรายการ (Description is required)');
    const used = lines.filter((l) => l.code || Number(l.debit) || Number(l.credit));
    if (used.length < 2) return setError('ต้องมีอย่างน้อย 2 บรรทัด (At least 2 lines)');
    for (const l of used) {
      if (!l.code) return setError('กรุณาเลือกบัญชีทุกบรรทัด (Select an account on every line)');
      const dr = Number(l.debit || 0);
      const cr = Number(l.credit || 0);
      if (dr < 0 || cr < 0) return setError('จำนวนเงินต้องไม่ติดลบ (Amounts cannot be negative)');
      if ((dr > 0) === (cr > 0)) return setError('แต่ละบรรทัดต้องมีเดบิตหรือเครดิตอย่างใดอย่างหนึ่ง (Each line needs either debit or credit)');
    }
    if (!balanced) {
      return setError(`ยอดเดบิตและเครดิตไม่เท่ากัน (Dr ${totalDr.toFixed(2)} / Cr ${totalCr.toFixed(2)})`);
    }
    onSave({
      id: Date.now(),
      date,
      ref: ref.trim(),
      description: description.trim(),
      lines: used.map((l) => {
        const acc = postable.find((a) => String(a.code) === String(l.code));
        return {
          code: String(l.code),
          name: acc ? acc.nameTh : '',
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
        };
      }),
    });
  };

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title">Create Journal (บันทึกรายการด้วยมือ)</div>
        <div style={{ fontSize: 13 }} className="text-muted">
          {virtualEnabled ? 'จะบันทึกเป็นสมุดรายวันเสมือน (VJ) รอการโพสต์' : 'จะโพสต์เข้าสมุดรายวัน (JV) ทันที'}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12, fontSize: 13 }}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>คำแนะนำการลงรายการ</div>
        <div style={{ marginBottom: 6 }}>
          ทรัพย์สิน ค่าใช้จ่าย สินค้า และเงินสด/ธนาคารที่เพิ่มขึ้น ลงด้าน <b>เดบิต (Dr)</b> · หนี้สิน ทุน และรายได้ที่เพิ่มขึ้น ลงด้าน <b>เครดิต (Cr)</b>
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 3 }}>
          {GUIDE.map(([activity, dr, cr]) => (
            <li key={activity}>
              <b>{activity}</b>: Dr {dr} / Cr {cr}
            </li>
          ))}
        </ul>
        <div className="text-muted" style={{ marginTop: 6 }}>
          ยอดเดบิตรวมต้องเท่ากับยอดเครดิตรวมเสมอ ภาษีซื้อ (1160) ลงด้าน Dr และภาษีขาย (2150) ลงด้าน Cr
        </div>
      </div>

      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label>วันที่ (Date)</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>เลขที่อ้างอิง (Reference)</label>
            <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="เช่น MJ-001" style={{ width: '100%' }} />
          </div>
        </div>
        <div>
          <label>คำอธิบาย (Description)</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: '100%' }} />
        </div>

        <table className="table">
          <thead>
            <tr>
              <th style={{ width: '40%' }}>บัญชี (Account)</th>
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
                  <input
                    type="number" min="0" step="0.01" className="text-end" style={{ width: '100%' }}
                    value={l.debit} onChange={(e) => updateLine(i, 'debit', e.target.value)}
                  />
                </td>
                <td>
                  <input
                    type="number" min="0" step="0.01" className="text-end" style={{ width: '100%' }}
                    value={l.credit} onChange={(e) => updateLine(i, 'credit', e.target.value)}
                  />
                </td>
                <td className="text-center">
                  <button
                    className="btn btn-outline btn-sm" style={{ color: '#dc2626' }}
                    onClick={() => removeLine(i)} disabled={lines.length <= 2} title="Remove line"
                  >
                    ×
                  </button>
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

        <div>
          <button className="btn btn-outline btn-sm" onClick={addLine}>+ Add line</button>
        </div>
        {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={save}>Save Journal</button>
        </div>
      </div>
    </div>
  );
}
