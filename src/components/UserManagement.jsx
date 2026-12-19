import React, { useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import {
  ROLES, MODULES, ACTIONS, ACTION_LABELS,
  STAFF_PRESET, READ_ONLY_PRESET, FULL_PRESET, resolvePermissions,
} from '../data/users';

const EMPTY = { username: '', password: '', displayName: '', email: '', role: 'staff', active: true, permissions: STAFF_PRESET };

export default function UserManagement({ users, currentUsername, currentTenantId, viewerIsSuperuser = false, onChange }) {
  const [form, setForm] = useState(null); // { mode: 'add'|'edit', id?, ...fields }
  const [error, setError] = useState('');

  // A tenant's admin only sees and manages users of the same tenant. Users without a tenant (the company's own accounts) are shown to them as before only when there is no tenant.
  const inScope = (u) => !currentTenantId || u.tenantId === currentTenantId;
  // Superuser accounts are visible only to a superuser; everyone else never sees them in the list.
  const visibleUsers = users.filter((u) => inScope(u) && (viewerIsSuperuser || u.role !== 'superuser'));

  const adminCount = (list) => list.filter((u) => u.role === 'admin' && u.active).length;

  const openAdd = () => { setForm({ mode: 'add', ...EMPTY }); setError(''); };
  const openEdit = (u) => {
    setForm({ mode: 'edit', ...u, permissions: resolvePermissions(u) });
    setError('');
  };

  const setPerm = (mod, action, value) => {
    setForm((f) => ({
      ...f,
      permissions: { ...f.permissions, [mod]: { ...f.permissions[mod], [action]: value } },
    }));
  };

  const applyPreset = (preset) => setForm((f) => ({ ...f, permissions: preset }));

  const save = () => {
    const username = form.username.trim();
    if (!username) return setError('กรุณาระบุชื่อผู้ใช้');
    if (users.some((u) => u.username === username && u.id !== form.id)) return setError('ชื่อผู้ใช้นี้มีอยู่แล้ว');
    if (form.mode === 'edit' && !visibleUsers.some((u) => u.id === form.id)) return setError('ไม่พบผู้ใช้นี้');
    if (!form.password) return setError('กรุณาระบุรหัสผ่าน');
    const item = {
      username,
      password: form.password,
      displayName: form.displayName.trim() || username,
      email: String(form.email || '').trim(),
      role: form.role === 'superuser' || form.role === 'admin' ? form.role : 'staff',
      active: !!form.active,
      permissions: form.permissions,
    };

    // Keep other tenants' users untouched: always save the full list.
    if (form.mode === 'add') {
      const nextId = users.reduce((m, u) => Math.max(m, u.id || 0), 0) + 1;
      const tenantPart = currentTenantId ? { tenantId: currentTenantId } : {};
      onChange([...users, { id: nextId, ...item, ...tenantPart }]);
    } else {
      const next = users.map((u) => (u.id === form.id ? { ...u, ...item } : u));
      // Always keep at least one active admin in this list.
      if (adminCount(next.filter(inScope)) === 0) return setError('ต้องมีผู้ดูแลระบบ (Admin) ที่ใช้งานได้อย่างน้อย 1 คน');
      onChange(next);
    }
    setForm(null);
  };

  const remove = (u) => {
    if (u.username === currentUsername) return;
    const next = users.filter((x) => x.id !== u.id);
    if (adminCount(next.filter(inScope)) === 0) return alert('ต้องมีผู้ดูแลระบบ (Admin) ที่ใช้งานได้อย่างน้อย 1 คน');
    if (!window.confirm(`ลบผู้ใช้ ${u.username} ?`)) return;
    onChange(next);
  };

  const isAdminForm = form?.role === 'admin';

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">User Management (ผู้ใช้งาน)</div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={18} /> Add User</button>
      </div>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">{form.mode === 'add' ? 'New user' : `Edit ${form.username}`}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label>ชื่อผู้ใช้ (Username)</label>
              <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </div>
            <div>
              <label>รหัสผ่าน (Password)</label>
              <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div>
              <label>ชื่อที่แสดง (Display name)</label>
              <input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            </div>
            <div>
              <label>อีเมล (Email, ใช้รับ OTP เมื่อลืมรหัสผ่าน)</label>
              <input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label>สิทธิ์ (Role)</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          {form.role === 'superuser' && <option value="superuser">{ROLES.superuser} (ทุกสิทธิ์ + ลบข้อมูลรายปีงบประมาณ)</option>}
                <option value="admin">{ROLES.admin} (ทุกสิทธิ์ + จัดการผู้ใช้)</option>
                <option value="staff">{ROLES.staff} (กำหนดสิทธิ์รายโมดูล)</option>
              </select>
            </div>
            <div>
              <label>สถานะ</label>
              <select value={form.active ? '1' : '0'} onChange={(e) => setForm({ ...form, active: e.target.value === '1' })}>
                <option value="1">ใช้งาน</option>
                <option value="0">ปิดใช้งาน</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong>สิทธิ์การใช้งานรายโมดูล (Module rights)</strong>
              {!isAdminForm && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => applyPreset(STAFF_PRESET)}>Default</button>
                  <button className="btn btn-outline btn-sm" onClick={() => applyPreset(READ_ONLY_PRESET)}>Read only</button>
                  <button className="btn btn-outline btn-sm" onClick={() => applyPreset(FULL_PRESET)}>Full</button>
                </div>
              )}
            </div>
            {isAdminForm && (
              <div className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>Admin มีสิทธิ์ทุกโมดูลโดยอัตโนมัติ</div>
            )}
            <table className="table">
              <thead>
                <tr>
                  <th>โมดูล</th>
                  {ACTIONS.map((a) => <th key={a} style={{ textAlign: 'center' }}>{ACTION_LABELS[a]}</th>)}
                </tr>
              </thead>
              <tbody>
                {MODULES.map((m) => (
                  <tr key={m.key}>
                    <td>{m.label}</td>
                    {ACTIONS.map((a) => (
                      <td key={a} style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          disabled={isAdminForm}
                          checked={isAdminForm ? true : !!form.permissions[m.key]?.[a]}
                          onChange={(e) => setPerm(m.key, a, e.target.checked)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={save}>Save user</button>
            <button className="btn btn-outline" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>ชื่อผู้ใช้</th>
              <th>ชื่อที่แสดง</th>
              <th>สิทธิ์</th>
              <th>สถานะ</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visibleUsers.map((u) => (
              <tr key={u.id}>
                <td>{u.username} {u.username === currentUsername && <span className="badge badge-confirmed">you</span>}</td>
                <td>{u.displayName}</td>
                <td>{ROLES[u.role] || 'Staff'}</td>
                <td>{u.active ? 'ใช้งาน' : 'ปิดใช้งาน'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => openEdit(u)}><Edit size={14} /> Edit</button>{' '}
                  {u.username !== currentUsername && (
                    <button className="btn btn-outline" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => remove(u)}><Trash2 size={14} /></button>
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
