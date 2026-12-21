import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_USERS, resolvePermissions, can as canOf } from '../data/users';
import { recordActivities } from '../utils/activityLog';
import ForgotPassword from './ForgotPassword';

// Client-side only: this keeps the UI gated but is NOT real security.
// Passwords are stored in the data collection "users" and are readable through the API.
// Replace with server-side authentication before exposing the app to a network.

const SESSION_KEY = 'easyflow.session';
const DEFAULT_IDLE_MS = 5 * 60 * 1000;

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
  tenantId: user.tenantId || null,
  role: user.role === 'superuser' || user.role === 'admin' ? user.role : 'staff',
  permissions: resolvePermissions(user),
});

export default function AuthGate({ children }) {
  const [session, setSession] = useState(getSession);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(!!session);

  // On every page load, refresh the session from the saved user list so the role
  // is never stale (e.g. a session saved before roles existed, or a role changed by an admin).
  useEffect(() => {
    if (!session) return;
    // A superuser inside a tenant app is not in that tenant's user list, so keep the session as saved.
    if (session.inTenant) { setChecking(false); return; }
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

  // Idle auto logout. The limit is set by the superuser in Admin Panel > Security (default 5 minutes).
  const idleLimitRef = useRef(DEFAULT_IDLE_MS);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/collections/sessionSettings')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        const m = Number(res?.data?.idleTimeoutMinutes);
        if (!cancelled && res?.exists && Number.isInteger(m) && m >= 1) idleLimitRef.current = m * 60 * 1000;
      })
      .catch(() => {});
    const onChange = (e) => {
      const m = Number(e.detail);
      if (Number.isInteger(m) && m >= 1) idleLimitRef.current = m * 60 * 1000;
    };
    window.addEventListener('easyflow:session-timeout', onChange);
    return () => {
      cancelled = true;
      window.removeEventListener('easyflow:session-timeout', onChange);
    };
  }, []);

  const sessionUser = session?.username;
  useEffect(() => {
    if (!sessionUser) return undefined;
    let lastActive = Date.now();
    const markActive = () => { lastActive = Date.now(); };
    const events = ['mousedown', 'mousemove', 'keydown', 'wheel', 'touchstart', 'scroll', 'click'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true, capture: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActive < idleLimitRef.current) return;
      clearInterval(timer);
      const current = getSession();
      if (current) recordActivities([{ action: 'logout', module: 'auth', ref: current.username, detail: 'auto logout: idle 5 minutes' }], current);
      sessionStorage.removeItem(SESSION_KEY);
      setSession(null);
      setTimeout(() => window.location.replace('/'), 300);
    }, 15000);
    return () => {
      clearInterval(timer);
      events.forEach((ev) => window.removeEventListener(ev, markActive, { capture: true }));
    };
  }, [sessionUser]);

  const login = async (e) => {
    e.preventDefault();
    setBusy(true);
    const attempted = username.trim();
    // The server checks the owner accounts and each tenant's own users.
    let user = null;
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: attempted, password }),
      });
      if (res.ok) user = (await res.json()).user;
    } catch {
      user = null;
    }
    setBusy(false);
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
    // Go back to the landing page (index.html) after logout.
    // Small delay so the logout activity record can be sent first.
    setTimeout(() => window.location.replace('/'), 300);
  };

  if (checking) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>;
  }

  if (!session && mode === 'forgot') {
    return (
      <ForgotPassword
        onBack={() => setMode('login')}
        onDone={(message) => { setNotice(message); setError(''); setMode('login'); }}
      />
    );
  }

  if (!session) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f3ff' }}>
        <form onSubmit={login} className="card" style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ fontSize: 20, textAlign: 'center' }}>Easy Flow</div>
          <div className="text-muted" style={{ textAlign: 'center', fontSize: 13 }}>เข้าสู่ระบบ</div>
          {notice && <div style={{ color: '#15803d', fontSize: 13 }}>{notice}</div>}
          <div>
            <label>ชื่อผู้ใช้ (Username)</label>
            <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>รหัสผ่าน (Password)</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)',
                  background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, lineHeight: 0,
                  color: 'inherit', opacity: 0.7,
                }}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div style={{ textAlign: 'right', marginTop: -6 }}>
            <button
              type="button"
              onClick={() => { setNotice(''); setError(''); setMode('forgot'); }}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.8, fontSize: 13, padding: 0 }}
            >
              ลืมรหัสผ่าน? (Forgot password)
            </button>
          </div>
          {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Checking...' : 'Log in'}
          </button>
          <a href="/" style={{ textAlign: 'center', fontSize: 13, color: 'inherit', opacity: 0.8 }}>
            &larr; Back to home (หน้าแรก)
          </a>
        </form>
      </div>
    );
  }

  // Superuser viewing a tenant's app (entered from the Admin Panel): show a banner to go back to the owner.
  const exitTenant = () => {
    const { tenantId, tenantName, inTenant, ...owner } = session;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(owner));
    window.location.reload();
  };

  return (
    <AuthContext.Provider value={{ user: session, logout, can: (m, a) => canOf(session.permissions, m, a) }}>
      {session.inTenant && (
        <div className="no-print" style={{ background: '#fef3c7', color: '#7c2d12', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
          <span>Superuser viewing tenant: <b>{session.tenantName || session.tenantId}</b></span>
          <button type="button" className="btn btn-outline btn-sm" onClick={exitTenant}>Back to owner</button>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}
