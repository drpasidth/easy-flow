import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_USERS, resolvePermissions, can as canOf } from '../data/users';
import { recordActivities } from '../utils/activityLog';

// Client-side only: this keeps the UI gated but is NOT real security.
// Passwords are stored in the data collection "users" and are readable through the API.
// Replace with server-side authentication before exposing the app to a network.

const SESSION_KEY = 'easyflow.session';

export const AuthContext = createContext({ user: null, can: () => false });
export const useAuth = () => useContext(AuthContext);

const getSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
};

// Reads the saved user list; falls back to the defaults if none has been saved yet.
async function loadUsers() {
  try {
    const res = await fetch('/api/collections/users');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();
    return result.exists && Array.isArray(result.data) ? result.data : DEFAULT_USERS;
  } catch {
    return DEFAULT_USERS;
  }
}

const toSession = (user) => ({
  username: user.username,
  displayName: user.displayName || user.username,
  role: user.role === 'superuser' || user.role === 'admin' ? user.role : 'staff',
  permissions: resolvePermissions(user),
});

export default function AuthGate({ children }) {
  const [session, setSession] = useState(getSession);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(!!session);

  // On every page load, refresh the session from the saved user list so the role
  // is never stale (e.g. a session saved before roles existed, or a role changed by an admin).
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    loadUsers().then((users) => {
      if (cancelled) return;
      const current = users.find((u) => u.username === session.username);
      if (!current || current.active === false) {
        sessionStorage.removeItem(SESSION_KEY);
        setSession(null);
      } else {
        const fresh = toSession(current);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
        setSession(fresh);
      }
      setChecking(false);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    const users = await loadUsers();
    const user = users.find((u) => u.username === username.trim() && u.password === password);
    setBusy(false);
    const attempted = username.trim();
    if (!user) {
      recordActivities([{ action: 'login_failed', module: 'auth', ref: attempted, detail: 'wrong username or password' }], { username: attempted });
      return setError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    }
    if (user.active === false) {
      recordActivities([{ action: 'login_failed', module: 'auth', ref: attempted, detail: 'account disabled' }], { username: attempted });
      return setError('บัญชีนี้ถูกปิดใช้งาน');
    }
    const next = toSession(user);
    recordActivities([{ action: 'login', module: 'auth', ref: next.username, detail: '' }], next);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    setPassword('');
    setError('');
  };

  const logout = () => {
    if (session) recordActivities([{ action: 'logout', module: 'auth', ref: session.username, detail: '' }], session);
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  };

  if (checking) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>;
  }

  if (!session) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f3ff' }}>
        <form onSubmit={login} className="card" style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ fontSize: 20, textAlign: 'center' }}>Easy Flow</div>
          <div className="text-muted" style={{ textAlign: 'center', fontSize: 13 }}>เข้าสู่ระบบ</div>
          <div>
            <label>ชื่อผู้ใช้ (Username)</label>
            <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>รหัสผ่าน (Password)</label>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%' }} />
          </div>
          {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Checking...' : 'Log in'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user: session, logout, can: (m, a) => canOf(session.permissions, m, a) }}>
      {children}
    </AuthContext.Provider>
  );
}
