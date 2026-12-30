import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Edit, Trash2, Download, Upload } from 'lucide-react';
import Pagination, { usePagination } from './Pagination';
import { useAuth } from './AuthGate';
import ContactImportMapper, { readContactSheet } from './ContactImportMapper';
import { findContactByKey } from '../utils/contactId';

export const CONTACT_TYPES = {
  customer: 'ลูกค้า (Customer)',
  vendor: 'ผู้ขาย (Vendor)',
  both: 'ลูกค้า/ผู้ขาย (Both)',
};

const EMPTY = { type: 'customer', customerId: '', code: '', branch: '', name: '', contactPerson: '', taxId: '', address: '', district: '', province: '', zip: '', region: '', salesPerson: '', phone: '', email: '', remark: '' };

export default function Contacts({ contacts, onSave, onImport, onDelete }) {
  const { can, user } = useAuth();
  const canCreate = can('contacts', 'create');
  const canEdit = can('contacts', 'edit');
  const canDelete = can('contacts', 'delete');
  const isAdmin = user?.role === 'admin' || user?.role === 'superuser';
  const [draft, setDraft] = useState(null); // Excel file waiting for column mapping
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [editing, setEditing] = useState(null); // contact being edited, or 'new'
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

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
    const customerId = form.customerId.trim();
    const dup = findContactByKey(contacts, customerId, editing === 'new' ? null : editing.id);
    if (dup) return setError(`contact_ID "${customerId}" ซ้ำกับ ${dup.name} กรุณาใช้รหัสอื่น`);
    const record = { ...form, customerId, name: form.name.trim(), taxId: form.taxId.trim() };
    if (editing !== 'new') record.id = editing.id;
    onSave(record);
    close();
  };
  // ---- Excel export ----
  const handleExportExcel = () => {
    const rows = contacts.map((c) => ({
      contact_ID: c.customerId || '',
      Code: c.code || '',
      Customer_name: c.name || '',
      Branch: c.branch || '',
      Address: c.address || '',
      Zip: c.zip || '',
      District: c.district || '',
      Province: c.province || '',
      Region: c.region || '',
      Email: c.email || '',
      Sales_person: c.salesPerson || '',
      Remark: c.remark || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
    XLSX.writeFile(wb, 'contacts-export.xlsx');
    setInfo('ส่งออกรายชื่อผู้ติดต่อเป็น Excel แล้ว');
    setError('');
  };

  // ---- Excel import (reads the file, then opens the column mapping step) ----
  const handleImportFile = (e) => {
    // Reset messages
    setError('');
    setInfo('');
    const file = e.target.files[0];
    // Reset the input so the same file can be selected again
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const { headers, dataRows } = readContactSheet(ev.target.result);
        if (dataRows.length === 0) { setError('ไฟล์ไม่มีข้อมูล'); return; }
        setDraft({ id: Date.now(), fileName: file.name, headers, dataRows });
      } catch (err) {
        console.error(err);
        setError('อ่านไฟล์ล้มเหลว');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const confirmImport = (imported) => {
    let added = imported.length;
    let skipped = 0;
    if (onImport) {
      const res = onImport(imported);
      if (res) { added = res.added; skipped = res.skipped; }
    } else {
      imported.forEach((c) => onSave({ ...c, id: undefined }));
    }
    setInfo(`นำเข้ารายชื่อผู้ติดต่อ ${added} รายการ${skipped ? `, ข้ามรหัส contact_ID ซ้ำ ${skipped} รายการ` : ''}`);
    setError('');
    setDraft(null);
  };



  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Contacts (รายชื่อผู้ติดต่อ)</div>
        {canCreate && <button className="btn btn-primary" onClick={openNew}><Plus size={18} /> Add Contact</button>}
            <button className="btn btn-outline" onClick={handleExportExcel}><Download size={16} /> Export Excel</button>
            <label htmlFor="importContactFile" className="btn btn-outline" style={{ margin: 0 }}>
              <Upload size={16} /> Import Excel
            </label>
            <input id="importContactFile" type="file" accept=".xlsx,.xls" onChange={handleImportFile} style={{ display: 'none' }} />
      </div>

      {!editing && error && <div className="card" style={{ marginBottom: 16, color: '#dc2626' }}>{error}</div>}
      {!editing && info && <div className="card" style={{ marginBottom: 16, color: '#0f766e' }}>{info}</div>}

      {draft && (
        <ContactImportMapper
          key={draft.id}
          defaultType={typeFilter !== 'all' ? typeFilter : 'customer'}
          existingContacts={contacts}
          fileName={draft.fileName}
          headers={draft.headers}
          dataRows={draft.dataRows}
          canMap={isAdmin}
          onConfirm={confirmImport}
          onCancel={() => setDraft(null)}
        />
      )}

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
            <div>
              <label>contact_ID (รหัสลูกค้า / รหัสผู้ขาย)</label>
              <input value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} />
            </div>
            <div>
              <label>Branch (สาขา)</label>
              <input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} />
            </div>
            <div>
              <label>Code (รหัส)</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Remark (หมายเหตุ)</label>
              <input value={form.remark} onChange={(e) => setForm({ ...form, remark: e.target.value })} />
            </div>
            <div>
              <label>District (อำเภอ/เขต)</label>
              <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
            </div>
            <div>
              <label>Province (จังหวัด)</label>
              <input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} />
            </div>
            <div>
              <label>Zip (รหัสไปรษณีย์)</label>
              <input value={form.zip} maxLength={5} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
            </div>
            <div>
              <label>Region (ภาค)</label>
              <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
            </div>
            <div>
              <label>Sales person (พนักงานขาย)</label>
              <input value={form.salesPerson} onChange={(e) => setForm({ ...form, salesPerson: e.target.value })} />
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
              <th>contact_ID</th>
              <th>Code</th>
              <th>Customer_name</th>
              <th>Branch</th>
              <th>Address</th>
              <th>Zip</th>
              <th>District</th>
              <th>Province</th>
              <th>Region</th>
              <th>Email</th>
              <th>Sales_person</th>
              <th>Remark</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={13} className="text-center text-muted">ไม่พบรายชื่อ</td></tr>
            ) : pg.pageItems.map((c) => (
              <tr key={c.id}>
                <td>{c.customerId || '—'}</td>
                <td>{c.code || '—'}</td>
                <td>{c.name}</td>
                <td>{c.branch || '—'}</td>
                <td>{c.address || '—'}</td>
                <td>{c.zip || '—'}</td>
                <td>{c.district || '—'}</td>
                <td>{c.province || '—'}</td>
                <td>{c.region || '—'}</td>
                <td>{c.email || '—'}</td>
                <td>{c.salesPerson || '—'}</td>
                <td>{c.remark || '—'}</td>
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
