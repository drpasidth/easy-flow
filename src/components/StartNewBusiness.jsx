import React, { useState } from 'react';

// Tenant admin only: clears all company data to zero and starts a new business.
// The admin must type the login password twice (both must match) before the data is cleared.
// The server checks the password again and backs up the company database first.
export default function StartNewBusiness({ username }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword('');
    setConfirm('');
    setError('');
  };

  const matches = password !== '' && password === confirm;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!password) return setError('กรุณาใส่รหัสผ่าน');
    if (password !== confirm) return setError('รหัสผ่านทั้งสองครั้งไม่ตรงกัน');
    setBusy(true);
    try {
      const res = await fetch('/api/tenant/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      window.alert(`เริ่มต้นกิจการใหม่แล้ว ข้อมูลเดิมถูกสำรองไว้ที่ data/backups/${body.backup}`);
      // Reload so every page reads the cleared data from the server.
      window.location.reload();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: '1rem', borderColor: '#dc2626' }}>
      <div className="card-title" style={{ marginBottom: '0.5rem', color: '#dc2626' }}>เริ่มต้นกิจการใหม่ (Start New Business)</div>
      <div className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
        ล้างข้อมูลทั้งหมดของบริษัทให้เป็น 0: รายการบัญชี เอกสารทุกประเภท ลูกค้า/ผู้ขาย สินค้า สต็อก เงินเดือน และยอดยกมาของผังบัญชี
        <br />
        จะเก็บไว้: ผู้ใช้งาน (users) และข้อมูลบริษัท (company settings) ระบบจะสำรองข้อมูลเดิมไว้ก่อนล้าง
        <br />
        <b>การกระทำนี้ย้อนกลับไม่ได้ (ต้องติดต่อผู้ดูแลระบบเพื่อกู้คืนจากไฟล์สำรอง)</b>
      </div>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        style={{ color: '#dc2626', borderColor: '#dc2626' }}
        onClick={() => setOpen(true)}
      >
        เริ่มต้นกิจการใหม่ (ล้างข้อมูลทั้งหมด)
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
        >
          <form
            onSubmit={submit}
            style={{ background: '#fff', color: '#111', borderRadius: 8, padding: 20, width: 'min(440px, 100%)', display: 'grid', gap: 12 }}
          >
            <div style={{ fontWeight: 700, fontSize: 16, color: '#dc2626' }}>ยืนยันการล้างข้อมูลทั้งหมด</div>
            <div style={{ fontSize: 13 }}>
              ผู้ใช้ <b>{username}</b> จะล้างข้อมูลทั้งหมดของบริษัทให้เป็น 0 — กรุณาใส่รหัสผ่านการเข้าสู่ระบบ 2 ครั้ง เพื่อยืนยัน
            </div>
            <div>
              <label>รหัสผ่าน (Password)</label>
              <input
                type="password" autoFocus autoComplete="current-password" value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                style={{ width: '100%' }} disabled={busy}
              />
            </div>
            <div>
              <label>ใส่รหัสผ่านอีกครั้ง (Confirm password)</label>
              <input
                type="password" autoComplete="current-password" value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setError(''); }}
                style={{ width: '100%' }} disabled={busy}
              />
              {confirm !== '' && (
                <div style={{ fontSize: 12, marginTop: 4, color: matches ? '#15803d' : '#dc2626' }}>
                  {matches ? 'รหัสผ่านตรงกัน' : 'รหัสผ่านยังไม่ตรงกัน'}
                </div>
              )}
            </div>
            {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={close} disabled={busy}>ยกเลิก</button>
              <button
                type="submit" className="btn" disabled={!matches || busy}
                style={{ background: '#dc2626', color: '#fff', borderColor: '#dc2626', opacity: !matches || busy ? 0.5 : 1 }}
              >
                {busy ? 'กำลังล้างข้อมูล…' : 'ล้างข้อมูลทั้งหมด'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
