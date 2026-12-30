import React, { useState } from 'react';

export const CONTACT_TYPE_OPTIONS = [
  ['customer', 'ลูกค้า (Customer)'],
  ['vendor', 'ผู้ขาย (Vendor)'],
  ['both', 'ลูกค้า/ผู้ขาย (Both)'],
];

const blankContact = (type) => ({ type, customerId: '', code: '', branch: '', remark: '', name: '', contactPerson: '', taxId: '', address: '', district: '', province: '', zip: '', region: '', salesPerson: '', phone: '', email: '' });

// Modal to create a new contact from inside another form.
// onSave receives the new contact record; the parent saves it and selects it.
export default function NewContactModal({ defaultType = 'customer', onSave, onClose }) {
  const [form, setForm] = useState(() => blankContact(defaultType));
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = () => {
    if (!form.name.trim()) return setError('กรุณาระบุชื่อ');
    if (form.taxId && !/^\d{13}$/.test(form.taxId.trim())) return setError('เลขผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก');
    onSave({ ...form, name: form.name.trim(), taxId: form.taxId.trim() });
  };

  const overlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
  const box = { background: '#fff', borderRadius: 8, padding: 20, width: 'min(640px, 92vw)', maxHeight: '90vh', overflowY: 'auto' };

  return (
    <div style={overlay} onClick={onClose}>
      <div style={box} onClick={(e) => e.stopPropagation()}>
        <div className="card-header"><span className="card-title">New Contact</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div>
            <label>Type</label>
            <select value={form.type} onChange={set('type')}>
              {CONTACT_TYPE_OPTIONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label>Name *</label>
            <input value={form.name} onChange={set('name')} autoFocus />
          </div>
          <div>
            <label>Contact person</label>
            <input value={form.contactPerson} onChange={set('contactPerson')} />
          </div>
          <div>
            <label>Tax ID (13 digits)</label>
            <input value={form.taxId} maxLength={13} onChange={set('taxId')} />
          </div>
          <div>
            <label>Phone</label>
            <input value={form.phone} onChange={set('phone')} />
          </div>
          <div>
            <label>Email</label>
            <input value={form.email} onChange={set('email')} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label>Address</label>
            <input value={form.address} onChange={set('address')} />
          </div>
        </div>
        {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
        <div style={{ marginTop: 16, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save}>Save Contact</button>
        </div>
      </div>
    </div>
  );
}
