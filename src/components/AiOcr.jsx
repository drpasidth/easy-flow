import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { getQrBaseUrl } from '../utils/productQr';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf';

// Map the account names n8n suggests (e.g. "Cash", "Accounts Payable", "Input VAT") to chart codes.
function guessCode(name, postable) {
  const s = String(name || '').toLowerCase();
  const find = (re) => postable.find((a) => re.test(a.nameTh || '') || re.test(a.nameEn || ''));
  if (!s) return '';
  if (/^(cash|เงินสด)$/.test(s)) return String(find(/เงินสด|cash/i)?.code || '');
  if (/accounts payable|payable|เจ้าหนี้/.test(s)) return String(find(/เจ้าหนี้การค้า|payable/i)?.code || '');
  if (/input vat|vat input|ภาษีซื้อ/.test(s)) return String(find(/ภาษีมูลค่าเพิ่มซื้อ|ภาษีซื้อ|input vat/i)?.code || '');
  if (/purchase/.test(s)) return String(find(/ซื้อ|purchase/i)?.code || '');
  const exact = postable.find((a) => String(a.code) === String(name));
  return exact ? String(exact.code) : '';
}

const normName = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

export default function AiOcr({ accounts = [], contacts = [], onCreateJournal, onCreateContact }) {
  const postable = useMemo(() => accounts.filter((a) => a.postable !== false && !a.header), [accounts]);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [configError, setConfigError] = useState('');
  const [draft, setDraft] = useState(null);
  const [lines, setLines] = useState([]);
  const [header, setHeader] = useState({ description: '', date: '', ref: '', vendorName: '', vendorTaxId: '' });

  const [mobileUrl, setMobileUrl] = useState('');
  const [qrImg, setQrImg] = useState('');
  const [inbox, setInbox] = useState([]);
  const [savedImages, setSavedImages] = useState([]);

  useEffect(() => {
    fetch('/api/ai-ocr/status').then((r) => r.json()).then((s) => setConfigError(s.error || '')).catch(() => {});
    loadInbox();
    getQrBaseUrl().then((base) => {
      const url = `${base}/mobile-ocr.html`;
      setMobileUrl(url);
      return QRCode.toDataURL(url, { width: 200, margin: 1 });
    }).then(setQrImg).catch(() => {});
  }, []);

  const loadInbox = () => {
    fetch('/api/ocr-inbox').then((r) => r.json()).then((d) => setInbox(d.items || [])).catch(() => {});
    fetch('/api/ocr-images').then((r) => r.json()).then((d) => setSavedImages(d.items || [])).catch(() => {});
  };

  // Loads a photo saved from the phone into the upload field, so it can be sent to OCR.
  const useSavedImage = async (img) => {
    setError('');
    try {
      const res = await fetch(`/api/ocr-images/${encodeURIComponent(img.id)}`);
      if (!res.ok) throw new Error('โหลดรูปไม่สำเร็จ');
      const blob = await res.blob();
      setFile(new File([blob], img.filename || `photo${img.ext}`, { type: img.mimeType }));
      setDraft(null);
      setLines([]);
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteSavedImage = async (img) => {
    await fetch(`/api/ocr-images/${encodeURIComponent(img.id)}`, { method: 'DELETE' }).catch(() => {});
    loadInbox();
  };

  const applyDraft = (d) => {
    setDraft(d);
    setHeader({
      description: d.description || '',
      date: d.date || '',
      ref: d.invoiceNumber || '',
      vendorName: d.vendorName || '',
      vendorTaxId: d.vendorTaxId || '',
    });
    setLines(d.lines.map((l) => ({
      code: guessCode(l.account, postable),
      description: l.description || '',
      debit: l.debit ? String(l.debit) : '',
      credit: l.credit ? String(l.credit) : '',
    })));
  };

  const useInboxItem = async (item) => {
    applyDraft(item.draft);
    setError('');
    await fetch(`/api/ocr-inbox/${encodeURIComponent(item.id)}`, { method: 'DELETE' }).catch(() => {});
    loadInbox();
  };

  const totalDr = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCr = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const balanced = lines.length >= 2 && Math.abs(totalDr - totalCr) < 0.005;

  const runOcr = async () => {
    setError('');
    if (!file) return setError('กรุณาเลือกหรือถ่ายไฟล์เอกสารก่อนส่ง');
    if (!consent) return setError('กรุณายินยอมให้ประมวลผลเอกสารด้วย AI-OCR ก่อนดำเนินการ');
    if (file.size > 10 * 1024 * 1024) return setError('ไฟล์ใหญ่เกิน 10 MB');
    setBusy(true);
    try {
      const res = await fetch('/api/ai-ocr', {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name) },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `OCR failed (${res.status})`);
      applyDraft(data.draft);
    } catch (err) {
      setError(`${err.message} — Try again`);
    } finally {
      setBusy(false);
    }
  };

  const updateLine = (i, patch) => setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const addLine = () => setLines((prev) => [...prev, { code: '', description: '', debit: '', credit: '' }]);
  const removeLine = (i) => setLines((prev) => prev.filter((_, idx) => idx !== i));

  // Vendor is "new" when no existing vendor (or customer) has the same tax ID or name.
  const vendorName = header.vendorName.trim();
  const vendorTaxId = header.vendorTaxId.trim();
  const isNewVendor = !!vendorName && !contacts.some((c) =>
    (vendorTaxId && String(c.taxId || '').trim() === vendorTaxId) || normName(c.name) === normName(vendorName));

  const createJournal = () => {
    if (!balanced) return setError(`ยอดเดบิตและเครดิตไม่เท่ากัน (Dr ${money(totalDr)} / Cr ${money(totalCr)})`);
    if (lines.some((l) => !l.code)) return setError('กรุณาเลือกบัญชีทุกบรรทัด');
    if (vendorTaxId && !/^\d{13}$/.test(vendorTaxId)) return setError('เลขผู้เสียภาษีผู้ขายต้องเป็นตัวเลข 13 หลัก');
    const je = {
      id: Date.now(),
      date: header.date || new Date().toISOString().slice(0, 10),
      ref: header.ref,
      description: header.description,
      lines: lines.map((l) => {
        const acc = postable.find((a) => String(a.code) === String(l.code));
        return { code: String(l.code), name: acc?.nameTh || '', debit: Number(l.debit || 0), credit: Number(l.credit || 0) };
      }),
    };
    onCreateJournal(je);
    if (isNewVendor && onCreateContact) {
      onCreateContact({ type: 'vendor', name: vendorName, taxId: vendorTaxId, contactPerson: '', address: '', phone: '', email: '' });
    }
    setDraft(null);
    setLines([]);
    setFile(null);
    setNote('');
    setConsent(false);
  };

  return (
    <div className="page">
      {busy && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: '24px 32px', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,.2)' }}>
            <div className="ocr-spinner" />
            <div style={{ marginTop: 12, fontWeight: 600, color: '#0f172a' }}>กำลังอ่านเอกสาร... รอสักครู่</div>
            <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>อาจใช้เวลา 10–60 วินาที</div>
          </div>
          <style>{`@keyframes ocr-spin { to { transform: rotate(360deg); } }
            .ocr-spinner { width: 44px; height: 44px; margin: 0 auto; border: 4px solid #e2e8f0; border-top-color: #2563eb; border-radius: 50%; animation: ocr-spin 0.8s linear infinite; }`}</style>
        </div>
      )}
      <div className="page-header" style={{ marginBottom: 12 }}>
        <div className="page-title">🤖 AI-OCR → Journal Draft</div>
        <small className="text-muted">ถ่าย/อัปโหลดใบเสร็จหรือใบกำกับ → ส่ง n8n OCR → ตรวจรายการ → ลงสมุดบัญชี</small>
      </div>

      {configError && <div className="card" style={{ marginBottom: 12, color: '#b45309' }}>{configError}</div>}

      <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        {qrImg ? <img src={qrImg} alt="QR มือถือ" width={160} height={160} /> : <span className="text-muted">กำลังสร้าง QR...</span>}
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontWeight: 600 }}>ถ่ายบิลด้วยมือถือ</div>
          <div className="text-muted" style={{ fontSize: 13, margin: '4px 0' }}>สแกน QR ด้วยมือถือที่อยู่ Wi-Fi เดียวกัน แล้วถ่ายรูปเอกสารส่งมาที่หน้านี้</div>
          {mobileUrl && <code style={{ fontSize: 12, wordBreak: 'break-all' }}>{mobileUrl}</code>}
        </div>
      </div>

      {savedImages.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="card-header"><span className="card-title">รูปที่บันทึกจากมือถือ ({savedImages.length})</span></div>
          <table className="table">
            <tbody>
              {savedImages.map((img) => (
                <tr key={img.id}>
                  <td>{img.filename}</td>
                  <td className="text-muted">{(img.size / 1024).toFixed(0)} KB · {new Date(img.createdAt).toLocaleString('th-TH')}</td>
                  <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => useSavedImage(img)}>ใช้รูปนี้</button>{' '}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => deleteSavedImage(img)}>ลบ</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-muted" style={{ fontSize: 12, marginTop: 6 }}>กด "ใช้รูปนี้" แล้วกด "ส่งไป OCR" ด้านล่าง</div>
        </div>
      )}

      {inbox.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="card-header"><span className="card-title">รับจากมือถือ ({inbox.length})</span></div>
          <table className="table">
            <tbody>
              {inbox.map((item) => (
                <tr key={item.id}>
                  <td>{item.draft?.vendorName || '-'} {item.draft?.invoiceNumber ? `· ${item.draft.invoiceNumber}` : ''}</td>
                  <td className="text-muted">{item.filename} · {new Date(item.createdAt).toLocaleString('th-TH')}</td>
                  <td className="text-end">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => useInboxItem(item)}>ใช้ร่างนี้</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-header"><span className="card-title">อัปโหลดเอกสาร</span></div>
        <div style={{ display: 'grid', gap: 10 }}>
          <input type="file" accept={ACCEPT} capture="environment" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          {file && <div className="text-muted">{file.name} · {(file.size / 1024).toFixed(0)} KB</div>}
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="หมายเหตุ (ถ้ามี)" style={{ padding: '6px 8px' }} />
          <label style={{ fontSize: 13 }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
            ยินยอมให้ระบบประมวลผลเอกสารด้วย AI-OCR (อาจส่งไฟล์ไปยังผู้ให้บริการภายนอก)
          </label>
          <div>
            <button type="button" className="btn btn-primary btn-sm" onClick={runOcr} disabled={busy || !!configError}>
              {busy ? 'กำลังอ่านเอกสาร...' : 'ส่งไป OCR'}
            </button>
          </div>
          {error && <div style={{ color: '#dc2626' }}>{error}</div>}
        </div>
      </div>

      {draft && (
        <div className="card">
          <div className="card-header"><span className="card-title">ผล OCR — ตรวจก่อนบันทึก</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
            <label>วันที่<input type="date" value={header.date} onChange={(e) => setHeader({ ...header, date: e.target.value })} style={{ width: '100%', padding: '6px 8px' }} /></label>
            <label>เลขที่ใบกำกับ<input type="text" value={header.ref} onChange={(e) => setHeader({ ...header, ref: e.target.value })} style={{ width: '100%', padding: '6px 8px' }} /></label>
            <label>ผู้ขาย{isNewVendor && <span style={{ color: '#2563eb', fontSize: 12 }}> (ใหม่ — จะเพิ่มในรายชื่อผู้ขาย)</span>}
              <input type="text" value={header.vendorName} onChange={(e) => setHeader({ ...header, vendorName: e.target.value })} style={{ width: '100%', padding: '6px 8px' }} /></label>
            <label>เลขผู้เสียภาษีผู้ขาย<input type="text" inputMode="numeric" maxLength={13} value={header.vendorTaxId} onChange={(e) => setHeader({ ...header, vendorTaxId: e.target.value })} style={{ width: '100%', padding: '6px 8px' }} /></label>
            <label style={{ gridColumn: 'span 3' }}>รายละเอียด<input type="text" value={header.description} onChange={(e) => setHeader({ ...header, description: e.target.value })} style={{ width: '100%', padding: '6px 8px' }} /></label>
          </div>
          <table className="table">
            <thead>
              <tr><th style={{ minWidth: 220 }}>บัญชี</th><th>รายละเอียด</th><th className="text-end">Debit</th><th className="text-end">Credit</th><th></th></tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    <select value={l.code} onChange={(e) => updateLine(i, { code: e.target.value })} style={{ width: '100%', padding: '4px' }}>
                      <option value="">— เลือกบัญชี —</option>
                      {postable.map((a) => <option key={a.code} value={a.code}>{a.code} {a.nameTh}</option>)}
                    </select>
                  </td>
                  <td><input value={l.description} onChange={(e) => updateLine(i, { description: e.target.value })} style={{ width: '100%', padding: '4px' }} /></td>
                  <td><input type="number" min="0" step="0.01" value={l.debit} onChange={(e) => updateLine(i, { debit: e.target.value })} className="text-end" style={{ width: '100%', padding: '4px' }} /></td>
                  <td><input type="number" min="0" step="0.01" value={l.credit} onChange={(e) => updateLine(i, { credit: e.target.value })} className="text-end" style={{ width: '100%', padding: '4px' }} /></td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => removeLine(i)} title="ลบบรรทัด">✕</button></td>
                </tr>
              ))}
              <tr style={{ fontWeight: 600 }}>
                <td colSpan={2} className="text-end">รวม (Total)</td>
                <td className="text-end">{money(totalDr)}</td>
                <td className="text-end">{money(totalCr)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>+ เพิ่มบรรทัด</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 8 }}>
            <span style={{ color: balanced ? '#16a34a' : '#dc2626' }}>{balanced ? 'Dr = Cr ✓' : 'ยอด Dr ≠ Cr'}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setDraft(null); setLines([]); }}>ทิ้งผล OCR</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={createJournal} disabled={!balanced}>ลงสมุดรายวัน</button>
            </div>
          </div>
          <div className="text-muted" style={{ marginTop: 8, fontSize: 12 }}>
            OCR เป็นผู้ช่วยอ่านเอกสาร — ต้องตรวจยอดเงิน บัญชี VAT และชื่อผู้ขายก่อนบันทึก
          </div>
          <div style={{ marginTop: 8, padding: '8px 10px', background: '#eff6ff', borderRadius: 6, fontSize: 13, lineHeight: 1.7 }}>
            <strong>จำหลักการบัญชี:</strong><br />
            • สินทรัพย์ (Assets) / เงินสด (Cash) / เงินฝากธนาคาร (Bank) <b>ลดลง → Cr</b><br />
            • ค่าใช้จ่าย (Expenses) <b>เพิ่มขึ้น → Dr</b><br />
            • ภาษีมูลค่าเพิ่ม (VAT) <b>เพิ่มขึ้น → Dr</b>
          </div>
        </div>
      )}
    </div>
  );
}
