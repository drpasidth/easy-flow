import React, { useState } from 'react';

// Two steps:
//  1. Enter username + email. The server checks them and emails a 6-digit OTP.
//  2. Enter the OTP and the new password.
export default function ForgotPassword({ onBack, onDone }) {
  const [step, setStep] = useState('request');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Reads the JSON reply; on failure, returns the server message or a generic one.
  const post = async (url, body) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `เกิดข้อผิดพลาด (HTTP ${res.status})`);
    return data;
  };

  const requestOtp = async (e) => {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await post('/api/auth/forgot/request', { username: username.trim(), email: email.trim() });
      setSentTo(data.email || email.trim());
      setStep('reset');
    } catch (err) {
      setError(err.message || 'ส่ง OTP ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) return setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
    if (newPassword !== confirm) return setError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
    setBusy(true);
    try {
      await post('/api/auth/forgot/reset', { username: username.trim(), otp: otp.trim(), newPassword });
      onDone('ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่');
    } catch (err) {
      setError(err.message || 'ตั้งรหัสผ่านไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f3ff' }}>
      {step === 'request' ? (
        <form onSubmit={requestOtp} className="card" style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ fontSize: 20, textAlign: 'center' }}>Easy Flow</div>
          <div className="text-muted" style={{ textAlign: 'center', fontSize: 13 }}>ลืมรหัสผ่าน (Forgot password)</div>
          <div>
            <label>ชื่อผู้ใช้ (Username)</label>
            <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>อีเมล (Email) ที่ลงทะเบียนไว้</label>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%' }} />
          </div>
          {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Checking...' : 'ส่งรหัส OTP (Send OTP)'}
          </button>
          <button type="button" onClick={onBack} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.8, fontSize: 13 }}>
            &larr; Back to login (กลับไปหน้าเข้าสู่ระบบ)
          </button>
        </form>
      ) : (
        <form onSubmit={resetPassword} className="card" style={{ width: 340, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-title" style={{ fontSize: 20, textAlign: 'center' }}>Easy Flow</div>
          <div className="text-muted" style={{ textAlign: 'center', fontSize: 13 }}>
            ส่งรหัส OTP ไปที่ <b>{sentTo}</b> แล้ว (มีอายุ 10 นาที)
          </div>
          <div>
            <label>รหัส OTP (6 หลัก)</label>
            <input autoFocus inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} style={{ width: '100%', letterSpacing: 4 }} />
          </div>
          <div>
            <label>รหัสผ่านใหม่ (New password)</label>
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label>ยืนยันรหัสผ่านใหม่ (Confirm)</label>
            <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={{ width: '100%' }} />
          </div>
          {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy || otp.length !== 6}>
            {busy ? 'Saving...' : 'ตั้งรหัสผ่านใหม่ (Reset password)'}
          </button>
          <button type="button" onClick={requestOtp} disabled={busy} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.8, fontSize: 13 }}>
            ไม่ได้รับ OTP? ส่งใหม่อีกครั้ง (Resend)
          </button>
          <button type="button" onClick={onBack} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.8, fontSize: 13 }}>
            &larr; Back to login (กลับไปหน้าเข้าสู่ระบบ)
          </button>
        </form>
      )}
    </div>
  );
}
