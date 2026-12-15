import React, { useState } from 'react';

const SUPPORT_EMAIL = 'psevolutionth@gmail.com';

// Message box opened from the sidebar footer. The message is saved in the app and emailed to PS Evolution.
export default function SupportMessageModal({ defaultName = '', onClose }) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const send = async () => {
    setError('');
    if (!message.trim()) return setError('Please write a message.');
    setBusy(true);
    try {
      const res = await fetch('/api/support-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Could not send (${res.status})`);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Could not send the message.');
    } finally {
      setBusy(false);
    }
  };

  const overlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
  const box = { background: '#fff', color: '#111', borderRadius: 8, padding: 20, width: 'min(520px, 92vw)', maxHeight: '90vh', overflowY: 'auto' };

  return (
    <div style={overlay} onClick={onClose}>
      <div style={box} onClick={(e) => e.stopPropagation()}>
        <div className="card-header"><span className="card-title">Contact PS Evolution</span></div>

        {result ? (
          <>
            <p style={{ marginTop: 12 }}>Thank you. Your message has been saved.</p>
            {result.emailed ? (
              <p>It was also emailed to {SUPPORT_EMAIL}.</p>
            ) : (
              <p style={{ color: '#b45309' }}>
                The email could not be sent, but your message is saved in the app.
                {result.emailError ? ` (${result.emailError})` : ''}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" onClick={onClose}>Close</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 12 }}>
              <div>
                <label>Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label>Your email (for a reply)</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label>Message *</label>
                <textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus style={{ width: '100%' }} />
              </div>
            </div>
            <p style={{ fontSize: 12, color: '#555', marginTop: 8 }}>Sent to {SUPPORT_EMAIL}</p>
            {error && <p style={{ color: '#b91c1c', marginTop: 8 }}>{error}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
              <button type="button" onClick={send} disabled={busy}>{busy ? 'Sending...' : 'Send'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
