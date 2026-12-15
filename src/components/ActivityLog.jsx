import React, { useEffect, useMemo, useState } from 'react';
import { recordActivities } from '../utils/activityLog';

const ACTION_LABELS = {
  login: 'Login',
  login_failed: 'Login failed',
  logout: 'Logout',
  create: 'Create',
  update: 'Update',
  delete: 'Delete',
  change: 'Change',
};
const CHANGE_ACTIONS = ['create', 'update', 'delete', 'change'];
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'login', label: 'Login' },
  { key: 'logout', label: 'Logout' },
  { key: 'changes', label: 'Changes' },
];
const SHOW_LIMIT = 500;

const formatTime = (iso) => {
  const d = new Date(iso);
  if (isNaN(d)) return iso || '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear() + 543} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const badgeStyle = (action) => {
  if (action === 'login') return { background: '#dcfce7', color: '#166534' };
  if (action === 'login_failed' || action === 'delete') return { background: '#fee2e2', color: '#991b1b' };
  if (action === 'logout') return { background: '#e2e8f0', color: '#334155' };
  if (action === 'create') return { background: '#dbeafe', color: '#1e40af' };
  return { background: '#fef3c7', color: '#92400e' };
};

export default function ActivityLog() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    setRows(null);
    fetch('/api/collections/activityLog')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((res) => setRows(res.exists && Array.isArray(res.data) ? res.data : []))
      .catch((err) => setError(`โหลด Activity Log ไม่สำเร็จ: ${err.message}`));
  };

  useEffect(() => { load(); }, []);

  const visibleIds = (list) => list.slice(0, SHOW_LIMIT).map((r) => r.id);

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Clicking the header box selects every visible row, or clears the selection if they are all selected.
  const toggleAll = () => {
    const ids = visibleIds(filtered);
    const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));
    setSelected(allSelected ? new Set() : new Set(ids));
  };

  // Re-reads the log before saving so entries added since the page loaded are kept.
  const deleteSelected = async () => {
    const ids = new Set(selected);
    if (!ids.size) return;
    if (!window.confirm(`Delete ${ids.size} selected activity log entr${ids.size === 1 ? 'y' : 'ies'}? This cannot be undone.`)) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/collections/activityLog');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cur = await res.json();
      const list = cur.exists && Array.isArray(cur.data) ? cur.data : [];
      const next = list.filter((r) => !ids.has(r.id));
      const put = await fetch('/api/collections/activityLog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!put.ok) throw new Error(`HTTP ${put.status}`);
      setRows(next);
      setSelected(new Set());
      recordActivities([{ action: 'delete', module: 'Activity Log', ref: '', detail: `${list.length - next.length} entries deleted` }]);
    } catch (err) {
      setError(`ลบ Activity Log ไม่สำเร็จ: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    return rows
      .slice()
      .reverse() // newest first
      .filter((r) => {
        if (filter === 'login' && r.action !== 'login' && r.action !== 'login_failed') return false;
        if (filter === 'logout' && r.action !== 'logout') return false;
        if (filter === 'changes' && !CHANGE_ACTIONS.includes(r.action)) return false;
        if (!q) return true;
        return [r.displayName, r.username, r.module, r.ref, r.detail, ACTION_LABELS[r.action]]
          .some((v) => String(v || '').toLowerCase().includes(q));
      });
  }, [rows, filter, query]);

  return (
    <div className="page">
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 8 }}>
          <span className="card-title">Activity Log</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`btn btn-sm ${filter === f.key ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            placeholder="ค้นหา (ผู้ใช้, เลขที่เอกสาร, โมดูล, รายละเอียด)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, minWidth: 240 }}
          />
          <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button>
          <button
            className="btn btn-sm"
            style={{ background: '#b91c1c', color: '#fff' }}
            disabled={busy || selected.size === 0}
            onClick={deleteSelected}
          >
            Delete selected ({selected.size})
          </button>
          <span className="text-muted" style={{ fontSize: 13 }}>
            {rows ? `${filtered.length} รายการ` : ''}
          </span>
        </div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626' }}>{error}</div>}
      {!error && !rows && <div className="card">Loading...</div>}

      {rows && (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 32 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all visible"
                    checked={filtered.length > 0 && visibleIds(filtered).every((id) => selected.has(id))}
                    onChange={toggleAll}
                  />
                </th>
                <th>Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Module</th>
                <th>Reference</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#94a3b8' }}>ไม่มีรายการ</td></tr>
              )}
              {filtered.slice(0, SHOW_LIMIT).map((r) => (
                <tr key={r.id} style={selected.has(r.id) ? { background: '#fef2f2' } : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label="Select entry"
                      checked={selected.has(r.id)}
                      onChange={() => toggleOne(r.id)}
                    />
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatTime(r.at)}</td>
                  <td>{r.displayName || r.username || '—'}</td>
                  <td>
                    <span className="badge" style={{ ...badgeStyle(r.action), padding: '2px 8px', borderRadius: 999, fontSize: 12 }}>
                      {ACTION_LABELS[r.action] || r.action}
                    </span>
                  </td>
                  <td>{r.module}</td>
                  <td>{r.ref}</td>
                  <td style={{ color: '#64748b' }}>{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > SHOW_LIMIT && (
            <div className="text-muted" style={{ padding: 12, fontSize: 13 }}>
              แสดง {SHOW_LIMIT} รายการล่าสุด จาก {filtered.length} (ใช้ตัวกรองเพื่อดูเพิ่มเติม)
            </div>
          )}
        </div>
      )}
    </div>
  );
}
