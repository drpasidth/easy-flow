import React, { useEffect, useState } from 'react';
import UserManagement from './UserManagement';
import ActivityLog from './ActivityLog';

const DAY_MS = 24 * 60 * 60 * 1000;

function trialEndFrom(approvedAt, trialDays) {
  return new Date(new Date(approvedAt).getTime() + Number(trialDays) * DAY_MS).toISOString();
}

function remainingDays(tenant) {
  if (tenant.status !== 'approved' || !tenant.trialEndsAt) return null;
  return Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / DAY_MS);
}

function optionLabel(t) {
  if (t.kind === 'membership') {
    return t.plan === 'biennial' ? 'Pay now: 2 years (9,000 THB)' : 'Pay now: 1 year (4,788 THB)';
  }
  return 'Free trial (30 days)';
}

const EDIT_FIELDS = [
  { key: 'company', label: 'Company', required: true },
  { key: 'address', label: 'Address' },
  { key: 'vat', label: 'VAT reg. no.' },
  { key: 'contact', label: 'Contact person', required: true },
  { key: 'mobile', label: 'Mobile', required: true },
  { key: 'email', label: 'Email', required: true },
  { key: 'username', label: 'Username', required: true },
  { key: 'password', label: 'Password (leave blank to keep)', type: 'text' },
];

const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };
const STATUS_COLOR = { pending: '#b45309', approved: '#15803d', rejected: '#b91c1c' };

// Admin panel: opened from the Admin button in the sidebar (superuser and admin only).
export default function AdminPanel({ users, currentUsername, currentTenantId, isSuperuser = false, onChange }) {
  const [tab, setTab] = useState('tenants');
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [resetting, setResetting] = useState(null);
  const [trialInputs, setTrialInputs] = useState({});
  const [shownPw, setShownPw] = useState({});
  const [editing, setEditing] = useState(null); // { id, draft }
  const [sendingId, setSendingId] = useState(null);
  // Session timeout (superuser only): minutes without activity before the screen logs out.
  const [idleMinutes, setIdleMinutes] = useState('5');
  const [idleInfo, setIdleInfo] = useState('');
  const [idleError, setIdleError] = useState('');

  useEffect(() => {
    if (!isSuperuser) return;
    fetch('/api/collections/sessionSettings')
      .then((r) => r.json())
      .then((res) => {
        const m = Number(res?.data?.idleTimeoutMinutes);
        if (res?.exists && Number.isInteger(m) && m >= 1) setIdleMinutes(String(m));
      })
      .catch(() => {});
  }, [isSuperuser]);

  const saveIdleTimeout = async () => {
    const n = Number(idleMinutes);
    if (!Number.isInteger(n) || n < 1 || n > 480) { setIdleError('Enter a whole number of minutes from 1 to 480.'); return; }
    setIdleError('');
    setIdleInfo('');
    try {
      const r = await fetch('/api/collections/sessionSettings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idleTimeoutMinutes: n }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      window.dispatchEvent(new CustomEvent('easyflow:session-timeout', { detail: n }));
      setIdleInfo(`Saved. Screens will log out after ${n} minute${n === 1 ? '' : 's'} of no activity.`);
    } catch (err) {
      setIdleError(`Could not save (${err.message}). Please try again.`);
    }
  };

  // Acceptance log of the PDPA notice and Service Agreement (superuser only, read-only).
  const [legalLog, setLegalLog] = useState([]);
  const [legalLoading, setLegalLoading] = useState(false);
  const [legalError, setLegalError] = useState('');

  useEffect(() => {
    if (tab !== 'legal' || !isSuperuser) return;
    setLegalLoading(true);
    setLegalError('');
    fetch('/api/collections/legalAcceptances')
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((res) => setLegalLog(Array.isArray(res.data) ? [...res.data].reverse() : []))
      .catch((err) => setLegalError(`Could not load the acceptance log (${err.message}).`))
      .finally(() => setLegalLoading(false));
  }, [tab, isSuperuser]);

  const loadTenants = () => {
    setLoading(true);
    fetch('/api/collections/tenants')
      .then((r) => r.json())
      .then((res) => setTenants(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError('Could not load tenants.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadTenants(); }, []);

  // Saves the whole tenant list back to the server.
  // Returns true when the list was saved.
  const persist = async (next) => {
    setError('');
    const prev = tenants;
    setTenants(next);
    try {
      const r = await fetch('/api/collections/tenants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!r.ok) throw new Error();
      return true;
    } catch {
      setTenants(prev);
      setError('Could not save. Please try again.');
      return false;
    }
  };

  const updateTenant = (id, patch) => {
    return persist(tenants.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  // Sends the approval acknowledgement to the tenant's email (uses SMTP from Company Settings).
  const sendApprovalEmail = async (t, trialDays, trialEndsAt) => {
    const isMembership = t.kind === 'membership';
    const lines = [
      `Dear ${t.contact || t.company},`,
      '',
      `Thank you for registering ${t.company} with Easy Flow. Your application has been approved.`,
      '',
      `Username: ${t.username}`,
      isMembership
        ? `Plan: ${optionLabel(t)}`
        : `Free trial: ${trialDays} days, until ${new Date(trialEndsAt).toLocaleDateString()}`,
      '',
      'You can now log in with the username and password you chose during registration.',
      '',
      'Best regards,',
      'Easy Flow',
    ];
    const r = await fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: t.email,
        subject: 'Your Easy Flow account has been approved',
        message: lines.join('\n'),
      }),
    });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${r.status}`);
    }
  };

  // Creates the tenant's own fresh database and its first admin login. Safe to retry.
  const provisionTenant = async (t) => {
    if (!t.password) throw new Error('this registration has no password, so no login can be created');
    const res = await fetch(`/api/tenants/${encodeURIComponent(t.id)}/provision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user: {
          username: t.username,
          password: t.password,
          displayName: t.contact || t.company || t.username,
        },
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
  };

  // Approval is saved only after the login is created and the acknowledgement email is sent.
  const approve = async (t) => {
    const days = Number(trialInputs[t.id] ?? t.trialDays ?? 30);
    const approvedAt = new Date().toISOString();
    const trialEndsAt = trialEndFrom(approvedAt, days);
    setError('');
    setSendingId(t.id);
    try {
      await provisionTenant(t);
    } catch (err) {
      setError(`Not approved: could not create the database/login for ${t.username} (${err.message}).`);
      setSendingId(null);
      return;
    }
    try {
      await sendApprovalEmail(t, days, trialEndsAt);
    } catch (err) {
      setError(`Not approved: the acknowledgement email to ${t.email} failed (${err.message}). Check SMTP in Company Settings and try again.`);
      setSendingId(null);
      return;
    }
    await updateTenant(t.id, {
      status: 'approved',
      trialDays: days,
      approvedAt,
      trialEndsAt,
      approvalEmailSentAt: new Date().toISOString(),
    });
    setSendingId(null);
  };

  const reject = (t) => updateTenant(t.id, { status: 'rejected' });

  const startEdit = (t) => {
    setError('');
    const draft = {};
    EDIT_FIELDS.forEach((f) => { draft[f.key] = t[f.key] ?? ''; });
    setEditing({ id: t.id, draft });
  };

  const saveEdit = () => {
    const d = editing.draft;
    const required = EDIT_FIELDS.filter((f) => f.required);
    const missing = required.find((f) => !String(d[f.key] || '').trim());
    if (missing) { setError(`${missing.label} is required.`); return; }
    if (d.password && String(d.password).length < 8) { setError('Password must be at least 8 characters.'); return; }
    const patch = {};
    EDIT_FIELDS.forEach((f) => { patch[f.key] = String(d[f.key] ?? '').trim(); });
    if (!patch.password) delete patch.password; // keep existing password if left blank
    updateTenant(editing.id, patch);
    setEditing(null);
  };

  // Superuser only: switches this session into the tenant's app. Data requests then carry the tenant id
  // (see utils/tenantFetch.js). "Back to owner" in the banner (AuthGate) leaves the tenant.
  const enterTenant = (t) => {
    if (!isSuperuser) return;
    let session = null;
    try { session = JSON.parse(sessionStorage.getItem('easyflow.session') || 'null'); } catch { session = null; }
    if (!session) return;
    sessionStorage.setItem('easyflow.session', JSON.stringify({ ...session, tenantId: t.id, tenantName: t.company, inTenant: true }));
    window.location.reload();
  };

  // Superuser only. The server checks the superuser's username and password again.
  // Clears the tenant's transactions and resets its chart of accounts to the default.
  const resetTenant = async (t) => {
    if (!isSuperuser) return;
    const ok = window.confirm(
      `Reset all data of "${t.company}"?\n\n` +
      '- Chart of accounts is replaced with the default chart (opening balances 0)\n' +
      '- All transactions are deleted: journals, invoices, receipts, quotations, orders, delivery notes, purchases, payables, credit/debit notes, stock movements\n' +
      '- Users, contacts, products, currencies and company settings are kept\n' +
      '- A backup of the tenant database is saved first\n\nContinue?',
    );
    if (!ok) return;
    const password = window.prompt(`Enter your superuser password (${currentUsername}) to confirm the reset of "${t.company}":`);
    if (password === null) return;
    setError('');
    setResetting(t.id);
    try {
      const r = await fetch(`/api/tenants/${encodeURIComponent(t.id)}/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUsername, password }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
      setInfo(`Reset "${t.company}" done. Backup: ${body.backup}. Chart of accounts: ${body.accounts} accounts.`);
    } catch (err) {
      setError(`Reset failed: ${err.message}`);
    } finally {
      setResetting(null);
    }
  };

  const deleteTenant = (t) => {
    if (!window.confirm(`Delete tenant "${t.company}"? This cannot be undone.`)) return;
    setError('');
    setShownPw((s) => { const n = { ...s }; delete n[t.id]; return n; });
    persist(tenants.filter((x) => x.id !== t.id));
  };

  // Changing the trial length on an approved tenant recalculates its end date from the approval date.
  const saveTrialDays = (t) => {
    const days = Number(trialInputs[t.id]);
    if (!Number.isFinite(days) || days < 0) { setError('Trial days must be 0 or more.'); return; }
    const patch = { trialDays: days };
    if (t.approvedAt) patch.trialEndsAt = trialEndFrom(t.approvedAt, days);
    updateTenant(t.id, patch);
  };

  const tabStyle = (key) => ({
    padding: '8px 16px',
    border: 'none',
    borderBottom: tab === key ? '2px solid var(--accent, #7c3aed)' : '2px solid transparent',
    background: 'transparent',
    fontWeight: tab === key ? 600 : 400,
    cursor: 'pointer',
  });

  const cell = { padding: '8px 10px', borderBottom: '1px solid var(--line, #e5e7eb)', textAlign: 'left', verticalAlign: 'middle' };

  const renderTenants = () => (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Tenants</h3>
      {error && <div style={{ color: '#b91c1c', marginBottom: 8 }}>{error}</div>}
      {info && <div style={{ color: '#15803d', marginBottom: 8 }}>{info}</div>}
      {loading ? <div>Loading…</div> : tenants.length === 0 ? (
        <div>No tenants yet. Free-trial requests from the signup page will appear here.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={cell}>Company</th>
                <th style={cell}>Contact</th>
                <th style={cell}>Username</th>
                <th style={cell}>Password</th>
                <th style={cell}>Option</th>
                <th style={cell}>Status</th>
                <th style={cell}>Trial (days)</th>
                <th style={cell}>Trial left</th>
                <th style={cell}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => {
                const left = remainingDays(t);
                return (
                <React.Fragment key={t.id}>
                  <tr>
                    <td style={cell}>
                      <div style={{ fontWeight: 600 }}>{t.company}</div>
                      <div style={{ fontSize: 12, opacity: 0.7 }}>{t.email}</div>
                    </td>
                    <td style={cell}>{t.contact}<div style={{ fontSize: 12, opacity: 0.7 }}>{t.mobile}</div></td>
                    <td style={cell}>{t.username}</td>
                    <td style={cell}>
                      {t.password ? (
                        <span>
                          <code>{shownPw[t.id] ? t.password : '••••••••'}</code>{' '}
                          <button type="button" onClick={() => setShownPw((s) => ({ ...s, [t.id]: !s[t.id] }))}>
                            {shownPw[t.id] ? 'Hide' : 'Show'}
                          </button>
                        </span>
                      ) : <span style={{ fontSize: 12, opacity: 0.6 }}>—</span>}
                    </td>
                    <td style={cell}>
                      {optionLabel(t)}
                      {t.paymentSlipAt && (
                        <div style={{ fontSize: 12, color: '#15803d' }}>Slip sent {new Date(t.paymentSlipAt).toLocaleString()}</div>
                      )}
                    </td>
                    <td style={{ ...cell, color: STATUS_COLOR[t.status], fontWeight: 600 }}>{STATUS_LABEL[t.status] || t.status}</td>
                    <td style={cell}>
                      <input
                        type="number"
                        min="0"
                        style={{ width: 70 }}
                        value={trialInputs[t.id] ?? t.trialDays ?? 30}
                        onChange={(e) => setTrialInputs({ ...trialInputs, [t.id]: e.target.value })}
                      />
                    </td>
                    <td style={cell}>
                      {left === null ? '-' : left <= 0 ? 'Expired' : `${left} days`}
                    </td>
                    <td style={cell}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {t.status !== 'approved' && (
                          <button type="button" className="btn btn-sm" disabled={sendingId === t.id} onClick={() => approve(t)}>
                            {sendingId === t.id ? 'Sending email…' : 'Approve'}
                          </button>
                        )}
                        {t.status !== 'rejected' && (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => reject(t)}>Reject</button>
                        )}
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => saveTrialDays(t)}>Save trial</button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(t)}>Edit</button>
                        {isSuperuser && t.status === 'approved' && (
                          <button type="button" className="btn btn-sm" onClick={() => enterTenant(t)}>Enter app</button>
                        )}
                        {isSuperuser && t.status === 'approved' && (
                          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#b91c1c' }} disabled={resetting === t.id} onClick={() => resetTenant(t)}>
                            {resetting === t.id ? 'Resetting…' : 'Tenant Reset'}
                          </button>
                        )}
                        <button type="button" className="btn btn-outline btn-sm" style={{ color: '#b91c1c' }} onClick={() => deleteTenant(t)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                  {editing && editing.id === t.id && (
                    <tr key={t.id + '-edit'}>
                      <td style={cell} colSpan={9}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                          {EDIT_FIELDS.map((f) => (
                            <label key={f.key} style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 2 }}>
                              {f.label}
                              <input
                                type={f.type || 'text'}
                                value={editing.draft[f.key] ?? ''}
                                onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, [f.key]: e.target.value } })}
                              />
                            </label>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                          <button type="button" className="btn btn-sm" onClick={saveEdit}>Save changes</button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="page">
      <h2 style={{ marginBottom: 8 }}>Admin Panel</h2>
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--line, #e5e7eb)', marginBottom: 16 }}>
        <button type="button" style={tabStyle('tenants')} onClick={() => setTab('tenants')}>Tenants</button>
        <button type="button" style={tabStyle('users')} onClick={() => setTab('users')}>User Management</button>
        <button type="button" style={tabStyle('activity')} onClick={() => setTab('activity')}>Activity Log</button>
        {isSuperuser && <button type="button" style={tabStyle('legal')} onClick={() => setTab('legal')}>Acceptance Log</button>}
        {isSuperuser && <button type="button" style={tabStyle('security')} onClick={() => setTab('security')}>Security</button>}
      </div>
      {tab === 'legal' && isSuperuser && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Acceptance log (PDPA notice and Service Agreement)</h3>
          <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 12 }}>
            Read-only record of every sign-up acceptance, newest first. Each entry is chained to the previous one by its hash,
            so a changed or deleted entry can be detected.
          </div>
          {legalError && <div style={{ color: '#b91c1c', marginBottom: 8 }}>{legalError}</div>}
          {legalLoading ? <div>Loading…</div> : legalLog.length === 0 ? (
            <div>No acceptances recorded yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th style={cell}>#</th>
                    <th style={cell}>Accepted at</th>
                    <th style={cell}>Type</th>
                    <th style={cell}>Company / contact</th>
                    <th style={cell}>Username / email</th>
                    <th style={cell}>Documents (version · SHA-256)</th>
                    <th style={cell}>IP / browser</th>
                    <th style={cell}>Entry hash</th>
                  </tr>
                </thead>
                <tbody>
                  {legalLog.map((e) => (
                    <tr key={e.hash || e.seq}>
                      <td style={cell}>{e.seq}</td>
                      <td style={cell}>{e.acceptedAt ? new Date(e.acceptedAt).toLocaleString() : '-'}</td>
                      <td style={cell}>{e.signupType}</td>
                      <td style={cell}>{e.company}<div style={{ fontSize: 12, opacity: 0.7 }}>{e.contact}</div></td>
                      <td style={cell}>{e.username}<div style={{ fontSize: 12, opacity: 0.7 }}>{e.email}</div></td>
                      <td style={cell}>
                        {(e.documents || []).map((d) => (
                          <div key={d.doc} style={{ fontSize: 12 }}>
                            {d.title} · v{d.version} · <code>{String(d.sha256 || '').slice(0, 12)}…</code>
                          </div>
                        ))}
                      </td>
                      <td style={cell}>
                        {e.ip}
                        <div style={{ fontSize: 11, opacity: 0.7, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.userAgent}</div>
                      </td>
                      <td style={cell}><code>{String(e.hash || '').slice(0, 12)}…</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {tab === 'tenants' && renderTenants()}
      {tab === 'security' && isSuperuser && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Session timeout</h3>
          <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 12 }}>
            Log out automatically after this many minutes with no mouse, keyboard or touch activity. Applies to all users and tenants.
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label>Minutes of inactivity</label>
            <input
              type="number"
              min="1"
              max="480"
              step="1"
              style={{ width: 90 }}
              value={idleMinutes}
              onChange={(e) => setIdleMinutes(e.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={saveIdleTimeout}>Save</button>
          </div>
          {idleError && <div style={{ color: '#b91c1c', marginTop: 8 }}>{idleError}</div>}
          {idleInfo && <div style={{ color: '#15803d', marginTop: 8 }}>{idleInfo}</div>}
        </div>
      )}
      {tab === 'users' && <UserManagement users={users} currentUsername={currentUsername} currentTenantId={currentTenantId} onChange={onChange} />}
      {tab === 'activity' && <ActivityLog />}
    </div>
  );
}
