import React, { useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import Pagination, { usePagination } from './Pagination';
import { useAuth } from './AuthGate';

export const CONTACT_TYPES = {
  customer: 'ลูกค้า (Customer)',
  vendor: 'ผู้ขาย (Vendor)',
  both: 'ลูกค้า/ผู้ขาย (Both)',
};

const EMPTY = { type: 'customer', name: '', contactPerson: '', taxId: '', address: '', phone: '', email: '' };

export default function Contacts({ contacts, onSave, onDelete }) {
  const { can } = useAuth();
  const canCreate = can('contacts', 'create');
  const canEdit = can('contacts', 'edit');
  const canDelete = can('contacts', 'delete');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [editing, setEditing] = useState(null); // contact being edited, or 'new'
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  const q = search.trim().toLowerCase();
  const visible = contacts.filter((c) =>
    (typeFilter === 'all' || c.type === typeFilter) &&
    (!q || c.name.toLowerCase().includes(q) || (c.taxId || '').includes(q) || (c.phone || '').includes(q)));

  const pg = usePagination(visible);

  const openNew = () => { setEditing('new'); setForm(EMPTY); setError(''); };
  const openEdit = (c) => { setEditing(c); setForm({ ...EMPTY, ...c }); setError(''); };
  const close = () => { setEditing(null); setForm(EMPTY); setError(''); };

  const handleSave = () => {
    if (!form.name.trim()) return setError('กรุณาระบุชื่อ');
    if (form.taxId && !/^\d{13}$/.test(form.taxId.trim())) return setError('เลขผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก');
    const record = { ...form, name: form.name.trim(), taxId: form.taxId.trim() };
    if (editing !== 'new') record.id = editing.id;
    onSave(record);
    close();
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Contacts (รายชื่อผู้ติดต่อ)</div>
        {canCreate && <button className="btn btn-primary" onClick={openNew}><Plus size={18} /> Add Contact</button>}
      </div>

      {editing && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">{editing === 'new' ? 'New contact' : `Edit ${editing.name}`}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <label>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(CONTACT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label>Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>Contact person</label>
              <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            </div>
            <div>
              <label>Tax ID (13 digits)</label>
              <input value={form.taxId} maxLength={13} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
            </div>
            <div>
              <label>Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label>Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Address</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
          </div>
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            {(editing === 'new' ? canCreate : canEdit) && <button className="btn btn-primary" onClick={handleSave}>Save</button>}
            <button className="btn btn-outline" onClick={close}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <input placeholder="ค้นหาชื่อ เลขผู้เสียภาษี หรือเบอร์โทร" value={search} onChange={(e) => setSearch(e.target.value)} style={{ flex: 1 }} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">ทุกประเภท</option>
            {Object.entries(CONTACT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Tax ID</th>
              <th>Phone</th>
              <th>Address</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={6} className="text-center text-muted">ไม่พบรายชื่อ</td></tr>
            ) : pg.pageItems.map((c) => (
              <tr key={c.id}>
                <td>{c.name}{c.contactPerson && <div className="text-muted">{c.contactPerson}</div>}</td>
                <td>{CONTACT_TYPES[c.type]}</td>
                <td>{c.taxId || '—'}</td>
                <td>{c.phone || '—'}</td>
                <td>{c.address || '—'}</td>
                <td className="text-center">
                  {canEdit && <button className="btn btn-outline btn-sm" onClick={() => openEdit(c)} title="Edit"><Edit size={16} /></button>}
                  {canDelete && <button className="btn btn-outline btn-sm" style={{ color: '#dc2626' }} onClick={() => onDelete(c.id)} title="Delete"><Trash2 size={16} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pg} />
      </div>
    </div>
  );
}
