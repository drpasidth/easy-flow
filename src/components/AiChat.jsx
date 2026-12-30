import React, { useMemo, useState } from 'react';

// Today's date in the user's local time (YYYY-MM-DD). Avoids the UTC off-by-one from toISOString().
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Floating AI button at the bottom-left. Questions go to the n8n AI Chat webhook (via /api/ai-chat).
// When the answer is a transaction, a journal draft is shown and can be posted to the journal.
export default function AiChat({ accounts = [], onCreateJournal }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'สวัสดีครับ ถามเรื่องการลงบัญชี ภาษี หรือขอให้แนะนำรายการบัญชีได้เลย' },
  ]);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');

  const postable = useMemo(() => accounts.filter((a) => a.postable !== false && !a.header), [accounts]);
  const nameOf = (code) => postable.find((a) => String(a.code) === String(code))?.nameTh || '';

  const send = async (e) => {
    e?.preventDefault();
    const message = input.trim();
    if (!message || busy) return;
    setError('');
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: message }]);
    setBusy(true);
    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          page: window.location.hash || window.location.pathname,
          accounts: postable.map((a) => ({ code: String(a.code), name: a.nameTh || a.nameEn || '' })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `AI error (${res.status})`);
      setMessages((m) => [...m, { role: 'assistant', text: data.answer, hasDraft: !!data.journalDraft }]);
      if (data.journalDraft) {
        const d = data.journalDraft;
        setDraft({
          date: d.date || localToday(),
          description: d.description || '',
          lines: d.lines.map((l) => ({ ...l, code: String(l.code), name: nameOf(l.code) })),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const updateDraftLine = (i, patch) => setDraft((d) => ({ ...d, lines: d.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)) }));
  const addDraftLine = () => setDraft((d) => ({ ...d, lines: [...d.lines, { code: '', name: '', description: '', debit: 0, credit: 0 }] }));
  const removeDraftLine = (i) => setDraft((d) => ({ ...d, lines: d.lines.filter((_, idx) => idx !== i) }));

  const totalDr = draft ? draft.lines.reduce((s, l) => s + Number(l.debit || 0), 0) : 0;
  const totalCr = draft ? draft.lines.reduce((s, l) => s + Number(l.credit || 0), 0) : 0;
  const balanced = !!draft && draft.lines.length >= 2 && Math.abs(totalDr - totalCr) < 0.005;

  const postDraft = () => {
    if (!balanced) return setError(`ยอด Dr ${money(totalDr)} ไม่เท่ากับ Cr ${money(totalCr)}`);
    if (draft.lines.some((l) => !l.code)) return setError('กรุณาเลือกบัญชีทุกบรรทัด');
    onCreateJournal({
      id: Date.now(),
      date: draft.date,
      ref: '',
      description: draft.description || 'AI Chat',
      lines: draft.lines.map((l) => ({
        code: String(l.code),
        name: nameOf(l.code),
        debit: Number(l.debit || 0),
        credit: Number(l.credit || 0),
      })),
    });
    setMessages((m) => [...m, { role: 'assistant', text: 'ลงสมุดรายวันเรียบร้อยแล้ว' }]);
    setDraft(null);
    setError('');
  };

  const lineInput = { width: '100%', padding: '4px', boxSizing: 'border-box' };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="AI ผู้ช่วยบัญชี"
          style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 900, borderRadius: 999, padding: '10px 16px', background: '#2563eb', color: '#fff', border: 'none', boxShadow: '0 4px 14px rgba(0,0,0,.25)', cursor: 'pointer', fontWeight: 600 }}
        >
          🤖 AI
        </button>
      )}

      {open && (
        <div style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 900, width: 'min(440px, calc(100vw - 32px))', maxHeight: '70vh', display: 'flex', flexDirection: 'column', background: '#fff', color: '#0f172a', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,.25)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#2563eb', color: '#fff', fontWeight: 600 }}>
            <span>🤖 AI ผู้ช่วยบัญชี</span>
            <button type="button" onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer' }} aria-label="ปิด">✕</button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'grid', gap: 8, minHeight: 120 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ justifySelf: m.role === 'user' ? 'end' : 'start', maxWidth: '85%', background: m.role === 'user' ? '#dbeafe' : '#f1f5f9', padding: '8px 10px', borderRadius: 8, whiteSpace: 'pre-wrap', fontSize: 14 }}>
                {m.text}
                {m.hasDraft && draft && <div style={{ fontSize: 12, color: '#2563eb', marginTop: 4 }}>↓ มีรายการบัญชีที่แนะนำ ตรวจแล้วกดลงสมุดรายวัน</div>}
              </div>
            ))}
            {busy && <div className="text-muted" style={{ fontSize: 13 }}>กำลังคิด... รอสักครู่</div>}

            {draft && (
              <div style={{ border: '1px solid #fcd34d', borderRadius: 8, padding: 8, background: '#fffbeb' }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>รายการบัญชีที่แนะนำ — ตรวจก่อนลงสมุด</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
                  <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} style={lineInput} />
                  <input type="text" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="รายละเอียด" style={lineInput} />
                </div>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr><th style={{ textAlign: 'left' }}>บัญชี</th><th style={{ textAlign: 'right' }}>Dr</th><th style={{ textAlign: 'right' }}>Cr</th><th></th></tr>
                  </thead>
                  <tbody>
                    {draft.lines.map((l, i) => (
                      <tr key={i}>
                        <td>
                          <select value={l.code} onChange={(e) => updateDraftLine(i, { code: e.target.value, name: nameOf(e.target.value) })} style={{ width: '100%', padding: 3 }}>
                            <option value="">— เลือกบัญชี —</option>
                            {postable.map((a) => <option key={a.code} value={a.code}>{a.code} {a.nameTh}</option>)}
                          </select>
                        </td>
                        <td><input type="number" min="0" step="0.01" value={l.debit} onChange={(e) => updateDraftLine(i, { debit: e.target.value })} style={{ width: 80, padding: 3, textAlign: 'right' }} /></td>
                        <td><input type="number" min="0" step="0.01" value={l.credit} onChange={(e) => updateDraftLine(i, { credit: e.target.value })} style={{ width: 80, padding: 3, textAlign: 'right' }} /></td>
                        <td><button type="button" onClick={() => removeDraftLine(i)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }} title="ลบบรรทัด">✕</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" onClick={addDraftLine} style={{ fontSize: 12, padding: '3px 8px', cursor: 'pointer' }}>+ เพิ่มบรรทัด</button>
                  <span style={{ fontSize: 12, color: balanced ? '#16a34a' : '#dc2626' }}>Dr {money(totalDr)} / Cr {money(totalCr)} {balanced ? '✓' : ''}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 8 }}>
                  <button type="button" onClick={() => setDraft(null)} style={{ fontSize: 12, padding: '4px 10px', cursor: 'pointer' }}>ทิ้ง</button>
                  <button type="button" onClick={postDraft} disabled={!balanced} style={{ fontSize: 12, padding: '4px 10px', cursor: balanced ? 'pointer' : 'not-allowed', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 4 }}>ลงสมุดรายวัน</button>
                </div>
              </div>
            )}
            {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}
          </div>

          <form onSubmit={send} style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid #e2e8f0' }}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="พิมพ์คำถาม เช่น ซื้อโต๊ะ 5,000 บาท จ่ายเงินสด"
              style={{ flex: 1, padding: '6px 8px' }}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !input.trim()}>ส่ง</button>
          </form>
        </div>
      )}
    </>
  );
}
