import React, { useEffect, useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import { DOC_THEMES, getDocThemeColor } from '../utils/docTheme';

// Company information printed on quotations, sales orders and delivery notes.
// Saved as a one-item list in SQLite (collection "companySettings").

const TAX_ID_PATTERN = /^\d{13}$/;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Budget year period, e.g. year 2026 starting in April -> 1 Apr 2026 – 31 Mar 2027.
function budgetYearPeriod(year, startMonth) {
  const y = Number(year);
  const m = Number(startMonth) || 1;
  if (!Number.isInteger(y)) return '';
  const endYear = m === 1 ? y : y + 1;
  const endMonth = m === 1 ? 12 : m - 1;
  const lastDay = new Date(endYear, endMonth, 0).getDate();
  return `1 ${MONTHS[m - 1].slice(0, 3)} ${y} – ${lastDay} ${MONTHS[endMonth - 1].slice(0, 3)} ${endYear}`;
}

const budgetKey = (year, startMonth) => `${year}-${Number(startMonth)}`;

// List of budget years. Falls back to the single budgetYear fields saved by earlier versions.
function getBudgetYears(form) {
  const list = Array.isArray(form.budgetYears) && form.budgetYears.length
    ? form.budgetYears
    : [{ year: form.budgetYear || String(new Date().getFullYear()), startMonth: form.budgetYearStartMonth || '1' }];
  return list.map((b) => ({ year: String(b.year), startMonth: String(b.startMonth), key: budgetKey(b.year, b.startMonth) }));
}

function activeBudgetOf(form) {
  const list = getBudgetYears(form);
  return list.find((b) => b.key === form.activeBudgetYear) || list[0];
}

export default function CompanySettings({ company, defaultCompany, onSave, isSuperuser = false, countBudgetYearRecords, onResetBudgetYear }) {
  const [form, setForm] = useState(company);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // Inline "create budget year" form: null when closed.
  const [newBudget, setNewBudget] = useState(null);
  const [newBudgetError, setNewBudgetError] = useState('');
  const budgetList = getBudgetYears(form);
  const activeBudget = activeBudgetOf(form);

  const openNewBudget = () => {
    const latest = Math.max(...budgetList.map((b) => Number(b.year)));
    setNewBudgetError('');
    setNewBudget({ year: String(latest + 1), startMonth: '1' });
  };

  const createBudgetYear = () => {
    const year = String(newBudget.year).trim();
    const startMonth = String(Number(newBudget.startMonth));
    if (!/^\d{4}$/.test(year)) return setNewBudgetError('Budget Year ต้องเป็นปี ค.ศ. 4 หลัก เช่น 2027');
    if (budgetList.some((b) => b.key === budgetKey(year, startMonth))) {
      return setNewBudgetError(`ปีงบประมาณ ${year} (เริ่ม ${MONTHS[Number(startMonth) - 1]}) มีอยู่แล้ว`);
    }
    const next = [...budgetList.map(({ year: y, startMonth: s }) => ({ year: y, startMonth: s })), { year, startMonth }];
    setMessage('');
    setForm((prev) => ({ ...prev, budgetYears: next, activeBudgetYear: budgetKey(year, startMonth) }));
    setNewBudget(null);
    setNewBudgetError('');
  };

  const setActiveBudget = (key) => {
    setMessage('');
    setForm((prev) => ({ ...prev, activeBudgetYear: key }));
  };

  // Superuser only: deletes the dated records (invoices, receipts, journals, ...) inside one budget year.
  const resetBudgetYearData = (b) => {
    if (!isSuperuser || !onResetBudgetYear) return;
    const counts = countBudgetYearRecords ? countBudgetYearRecords(b) : {};
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    setMessage('');
    if (total === 0) return setError(`ไม่มีข้อมูลในปีงบประมาณ ${b.year} ให้ลบ`);
    const typed = window.prompt(
      `ลบข้อมูลทั้งหมดในปีงบประมาณ ${b.year} (${budgetYearPeriod(b.year, b.startMonth)})?\n\n` +
      `จำนวนรายการที่จะถูกลบ: ${total}\n` +
      `(ใบสั่งซื้อ/ขาย, ใบเสนอราคา, ใบแจ้งหนี้, ใบเสร็จ, ใบส่งของ, ใบลดหนี้/เพิ่มหนี้, เจ้าหนี้, สมุดรายวัน, การเคลื่อนไหวสต็อก)\n` +
      `ข้อมูลหลัก (สินค้า, ลูกค้า/ผู้ขาย, ผังบัญชี) จะไม่ถูกลบ\n\n` +
      `พิมพ์ปี ${b.year} เพื่อยืนยัน:`
    );
    if (typed === null) return;
    if (typed.trim() !== b.year) return setError(`ยกเลิก: ไม่ได้พิมพ์ปี ${b.year} ไม่มีการลบข้อมูล`);
    setError('');
    onResetBudgetYear(b);
    setMessage(`ลบข้อมูลในปีงบประมาณ ${b.year} แล้ว (${total} รายการ)`);
  };

  const removeBudgetYear = (key) => {
    if (budgetList.length <= 1) return;
    const next = budgetList.filter((b) => b.key !== key).map(({ year, startMonth }) => ({ year, startMonth }));
    setMessage('');
    setForm((prev) => ({
      ...prev,
      budgetYears: next,
      activeBudgetYear: activeBudget.key === key ? budgetKey(next[0].year, next[0].startMonth) : prev.activeBudgetYear,
    }));
  };

  // Pick up values loaded from the server after the first render.
  useEffect(() => { setForm(company); }, [company]);

  const set = (field, value) => {
    setMessage('');
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Per-form theme colors. An empty value means "use the accent color".
  const setTheme = (key, value) => {
    setMessage('');
    setForm((prev) => ({ ...prev, formThemes: { ...(prev.formThemes || {}), [key]: value } }));
  };

  // Reads a PNG/JPG/WEBP image and stores it as a data URL in the company settings.
  const importImage = (field) => (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError('ไฟล์ต้องเป็น PNG, JPG หรือ WEBP');
    if (file.size > 1024 * 1024) return setError('ไฟล์รูปต้องมีขนาดไม่เกิน 1 MB');
    const reader = new FileReader();
    reader.onload = () => {
      setError('');
      set(field, reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!String(form.name_th || '').trim()) return setError('กรุณากรอกชื่อบริษัท (ภาษาไทย)');
    if (form.taxId && !TAX_ID_PATTERN.test(String(form.taxId).trim())) return setError('เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก');
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (form.senderEmail && !emailRe.test(String(form.senderEmail).trim())) return setError('Sender Email ไม่ถูกต้อง');
    if (form.replyTo && !emailRe.test(String(form.replyTo).trim())) return setError('Reply-To Email ไม่ถูกต้อง');
    if (form.ccEmail && !emailRe.test(String(form.ccEmail).trim())) return setError('CC Email ไม่ถูกต้อง');
    if (form.smtpPort && (Number(form.smtpPort) < 1 || Number(form.smtpPort) > 65535)) return setError('SMTP Port ต้องอยู่ระหว่าง 1-65535');
    const budgetList = getBudgetYears(form);
    if (budgetList.length === 0) return setError('กรุณาสร้างปีงบประมาณอย่างน้อย 1 ปี');
    const seen = new Set();
    for (const b of budgetList) {
      if (!/^\d{4}$/.test(b.year)) return setError('Budget Year ต้องเป็นปี ค.ศ. 4 หลัก เช่น 2026');
      if (!Number.isInteger(Number(b.startMonth)) || Number(b.startMonth) < 1 || Number(b.startMonth) > 12) return setError('เดือนเริ่มต้นของปีงบประมาณต้องอยู่ระหว่าง 1-12');
      if (seen.has(b.key)) return setError(`ปีงบประมาณ ${b.year} (เริ่ม ${MONTHS[Number(b.startMonth) - 1]}) ซ้ำกัน`);
      seen.add(b.key);
    }
    const activeBudget = activeBudgetOf(form);
    const vat = Number(form.vatRate);
    if (form.vatRate === '' || Number.isNaN(vat) || vat < 0) return setError('อัตราภาษีมูลค่าเพิ่มต้องเป็นตัวเลข');

    setError('');
    onSave({
      ...form,
      name_th: form.name_th.trim(),
      name_en: (form.name_en || '').trim(),
      address_th: (form.address_th || '').trim(),
      address_en: (form.address_en || '').trim(),
      taxId: (form.taxId || '').trim(),
      phone: (form.phone || '').trim(),
      senderName: (form.senderName || '').trim(),
      senderEmail: (form.senderEmail || '').trim(),
      replyTo: (form.replyTo || '').trim(),
      ccEmail: (form.ccEmail || '').trim(),
      smtpHost: (form.smtpHost || '').trim(),
      smtpPort: String(form.smtpPort ?? '').trim(),
      smtpSecurity: form.smtpSecurity || 'starttls',
      smtpUser: (form.smtpUser || '').trim(),
      smtpPassword: form.smtpPassword || '',
      poEmailSubject: (form.poEmailSubject || '').trim(),
      quoEmailSubject: (form.quoEmailSubject || '').trim(),
      emailSignature: (form.emailSignature || '').trim(),
      vatRate: String(form.vatRate).trim(),
      // Budget years: full list plus the active one (also kept in budgetYear / budgetYearStartMonth).
      budgetYears: budgetList.map(({ year, startMonth }) => ({ year, startMonth: String(Number(startMonth)) })),
      activeBudgetYear: activeBudget.key,
      budgetYear: activeBudget.year,
      budgetYearStartMonth: String(Number(activeBudget.startMonth)),
    });
    setMessage('บันทึกข้อมูลบริษัทแล้ว');
  };

  const handleReset = () => {
    if (!window.confirm('คืนค่าข้อมูลบริษัทเป็นค่าเริ่มต้นใช่หรือไม่?')) return;
    setError('');
    setForm(defaultCompany);
    onSave({ ...defaultCompany });
    setMessage('คืนค่าเริ่มต้นแล้ว');
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Company Settings (ข้อมูลบริษัท)</div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={handleReset}>
            <RotateCcw size={18} /> Reset to Default
          </button>
          <button className="btn btn-success" onClick={handleSave}>
            <Save size={18} /> Save Company
          </button>
        </div>
      </div>

      {error && <div className="card" style={{ color: '#dc2626', marginBottom: 12 }}>{error}</div>}
      {message && !error && <div className="card" style={{ color: '#16a34a', marginBottom: 12 }}>{message}</div>}

      <div className="card">
        <div className="card-title" style={{ marginBottom: '1rem' }}>Company Information</div>
        <div className="row-2">
          <div className="col">
            <label>Company Name (TH) *</label>
            <input type="text" value={form.name_th || ''} onChange={(e) => set('name_th', e.target.value)} />
          </div>
          <div className="col">
            <label>Company Name (EN)</label>
            <input type="text" value={form.name_en || ''} onChange={(e) => set('name_en', e.target.value)} />
          </div>
        </div>

        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Address (TH)</label>
            <textarea rows={3} value={form.address_th || ''} onChange={(e) => set('address_th', e.target.value)} />
          </div>
          <div className="col">
            <label>Address (EN)</label>
            <textarea rows={3} value={form.address_en || ''} onChange={(e) => set('address_en', e.target.value)} />
          </div>
        </div>

        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Tax ID (13 digits)</label>
            <input type="text" inputMode="numeric" maxLength={13} value={form.taxId || ''} onChange={(e) => set('taxId', e.target.value)} />
          </div>
          <div className="col">
            <label>Phone</label>
            <input type="text" value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Email Settings</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Used when sending Purchase Orders and Quotations to customers and vendors.
        </div>
        <div className="row-2">
          <div className="col">
            <label>Sender Name</label>
            <input type="text" value={form.senderName || ''} onChange={(e) => set('senderName', e.target.value)} />
          </div>
          <div className="col">
            <label>Sender Email *</label>
            <input type="email" value={form.senderEmail || ''} onChange={(e) => set('senderEmail', e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Reply-To Email</label>
            <input type="email" value={form.replyTo || ''} onChange={(e) => set('replyTo', e.target.value)} />
          </div>
          <div className="col">
            <label>CC Email (optional)</label>
            <input type="email" value={form.ccEmail || ''} onChange={(e) => set('ccEmail', e.target.value)} />
          </div>
        </div>

        <div className="card-title" style={{ margin: '1.25rem 0 0.75rem' }}>SMTP Server</div>
        <div className="row-2">
          <div className="col">
            <label>SMTP Host</label>
            <input type="text" placeholder="smtp.example.com" value={form.smtpHost || ''} onChange={(e) => set('smtpHost', e.target.value)} />
          </div>
          <div className="col">
            <label>SMTP Port</label>
            <input type="number" min="1" max="65535" placeholder="587" value={form.smtpPort ?? ''} onChange={(e) => set('smtpPort', e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Connection Security</label>
            <select value={form.smtpSecurity || 'starttls'} onChange={(e) => set('smtpSecurity', e.target.value)}>
              <option value="starttls">STARTTLS (port 587)</option>
              <option value="ssl">SSL/TLS (port 465)</option>
              <option value="none">None (port 25)</option>
            </select>
          </div>
          <div className="col">
            <label>SMTP Username</label>
            <input type="text" autoComplete="off" value={form.smtpUser || ''} onChange={(e) => set('smtpUser', e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>SMTP Password / App Password</label>
            <input type="password" autoComplete="new-password" value={form.smtpPassword || ''} onChange={(e) => set('smtpPassword', e.target.value)} />
          </div>
        </div>

        <div className="card-title" style={{ margin: '1.25rem 0 0.75rem' }}>Message Defaults</div>
        <div className="row-2">
          <div className="col">
            <label>Purchase Order Subject</label>
            <input type="text" placeholder="Purchase Order {no}" value={form.poEmailSubject || ''} onChange={(e) => set('poEmailSubject', e.target.value)} />
          </div>
          <div className="col">
            <label>Quotation Subject</label>
            <input type="text" placeholder="Quotation {no}" value={form.quoEmailSubject || ''} onChange={(e) => set('quoEmailSubject', e.target.value)} />
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Email Signature</label>
            <textarea rows={3} value={form.emailSignature || ''} onChange={(e) => set('emailSignature', e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Company Logo, Signature &amp; Company Seal</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Used on all print documents (Quotation, Invoice, Receipt, Credit/Debit Notes, Purchase Orders, Sales Orders).
          Use a PNG with transparent background (max 1 MB). Click Save Company after importing.
        </div>
        <div className="row-2">
          {[
            { field: 'logoImage', label: 'Company Logo', button: 'Import Logo', alt: 'Company logo' },
            { field: 'signatureImage', label: 'Signature', button: 'Import Signature', alt: 'Signature' },
            { field: 'sealImage', label: 'Company Seal', button: 'Import Company Seal', alt: 'Company seal' },
          ].map((item) => (
            <div className="col" key={item.field}>
              <label>{item.label}</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="btn btn-outline" style={{ cursor: 'pointer', margin: 0 }}>
                  {item.button}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: 'none' }}
                    onChange={importImage(item.field)}
                  />
                </label>
                {form[item.field] && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => set(item.field, '')}>Remove</button>
                )}
              </div>
              {form[item.field] && (
                <div style={{ marginTop: 8, border: '1px dashed #cbd5e1', padding: 8, background: '#fff', display: 'inline-block' }}>
                  <img src={form[item.field]} alt={item.alt} style={{ maxHeight: 90, maxWidth: 240, display: 'block' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: '0.5rem' }}>
          <div className="card-title">Budget Year (ปีงบประมาณ)</div>
          <button type="button" className="btn btn-outline btn-sm" onClick={openNewBudget} disabled={!!newBudget}>
            + Create new budget year
          </button>
        </div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          A budget year is 12 months starting from the month you choose. Name it by the year it starts in. The active one is used for the current budget.
        </div>

        {newBudget && (
          <div style={{ border: '1px dashed #cbd5e1', padding: 12, borderRadius: 6, marginBottom: '1rem' }}>
            {newBudgetError && <div style={{ color: '#dc2626', marginBottom: 8 }}>{newBudgetError}</div>}
            <div className="row-2">
              <div className="col">
                <label>Budget Year *</label>
                <input type="number" min="1900" max="2999" value={newBudget.year} onChange={(e) => setNewBudget({ ...newBudget, year: e.target.value })} />
              </div>
              <div className="col">
                <label>Starting Month *</label>
                <select value={newBudget.startMonth} onChange={(e) => setNewBudget({ ...newBudget, startMonth: e.target.value })}>
                  {MONTHS.map((name, i) => (
                    <option key={name} value={String(i + 1)}>{name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="meta-line" style={{ marginTop: '0.75rem' }}>
              Period: {budgetYearPeriod(newBudget.year, newBudget.startMonth) || '—'}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn btn-success btn-sm" onClick={createBudgetYear}>Create &amp; set active</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setNewBudget(null); setNewBudgetError(''); }}>Cancel</button>
            </div>
          </div>
        )}

        <table className="table">
          <thead>
            <tr>
              <th>Active</th>
              <th>Budget Year</th>
              <th>Starting Month</th>
              <th>Period</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {budgetList.map((b) => (
              <tr key={b.key}>
                <td>
                  <input type="radio" name="activeBudgetYear" checked={b.key === activeBudget.key} onChange={() => setActiveBudget(b.key)} aria-label={`Set ${b.year} active`} />
                </td>
                <td>{b.year}</td>
                <td>{MONTHS[Number(b.startMonth) - 1]}</td>
                <td>{budgetYearPeriod(b.year, b.startMonth)}</td>
                <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                  {isSuperuser && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: '#dc2626', borderColor: '#dc2626', marginRight: 6 }}
                      onClick={() => resetBudgetYearData(b)}
                      title="Superuser only: delete all records dated in this budget year"
                    >
                      Reset all data
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => removeBudgetYear(b.key)}
                    disabled={budgetList.length <= 1}
                    title={budgetList.length <= 1 ? 'At least one budget year is required' : 'Remove this budget year'}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '1rem' }}>Document Settings</div>
        <div className="row-2">
          <div className="col">
            <label>VAT Rate (%)</label>
            <input type="number" min="0" step="0.01" value={form.vatRate ?? ''} onChange={(e) => set('vatRate', e.target.value)} />
          </div>
          <div className="col">
            <label>Accent Color</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input type="color" value={form.accentColor || '#7c3aed'} onChange={(e) => set('accentColor', e.target.value)} style={{ width: 56, padding: 2 }} />
              <input type="text" value={form.accentColor || ''} onChange={(e) => set('accentColor', e.target.value)} />
            </div>
          </div>
        </div>
        <div className="meta-line" style={{ marginTop: '0.75rem' }}>
          The accent color is used for the document title, table header and totals on printed documents.
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '1rem' }}>Print Layout Preferences</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Choose the default print layout for each document type. Users can still switch layouts in the print preview.
          <br />
          <strong>Modern (v3)</strong> - FOOBAR LABS style with centered header, logo, inline totals.<br />
          <strong>Classic (v1)</strong> - Side-by-side header with customer cards and signature blocks.
        </div>
        <div className="row-2">
          <div className="col">
            <label>Quotation Layout</label>
            <select value={form.quotationLayout || 'v3'} onChange={(e) => set('quotationLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
          <div className="col">
            <label>Invoice Layout</label>
            <select value={form.invoiceLayout || 'v3'} onChange={(e) => set('invoiceLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Receipt Layout</label>
            <select value={form.receiptLayout || 'v3'} onChange={(e) => set('receiptLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
          <div className="col">
            <label>Credit Note Layout</label>
            <select value={form.creditNoteLayout || 'v3'} onChange={(e) => set('creditNoteLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Debit Note Layout</label>
            <select value={form.debitNoteLayout || 'v3'} onChange={(e) => set('debitNoteLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
          <div className="col">
            <label>Sales Order Layout</label>
            <select value={form.salesOrderLayout || 'v3'} onChange={(e) => set('salesOrderLayout', e.target.value)}>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </div>
        </div>
        <div className="row-2" style={{ marginTop: '1rem' }}>
          <div className="col">
            <label>Purchase Order Layout</label>
            <select value={form.purchaseOrderLayout || 'v1'} onChange={(e) => set('purchaseOrderLayout', e.target.value)}>
              <option value="v1">Classic (v1) - Side by Side (with signature/seal options)</option>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
            </select>
          </div>
          <div className="col">
            <label>Delivery Note Layout</label>
            <select value={form.deliveryNoteLayout || 'v1'} onChange={(e) => set('deliveryNoteLayout', e.target.value)}>
              <option value="v1">Classic (v1) - Current Style</option>
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Form Color Themes</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Color used for buttons, focus outlines and headings on the Quotation, Invoice, Receipt, Delivery Note and Credit/Debit Note forms.
          Leave a color at the accent color above to match it.
        </div>
        <div className="row-2">
          {DOC_THEMES.map((t) => {
            const value = getDocThemeColor(form, t.key);
            return (
              <div className="col" key={t.key}>
                <label>{t.label}</label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={value}
                    onChange={(e) => setTheme(t.key, e.target.value)}
                    style={{ width: 56, padding: 2 }}
                  />
                  <input type="text" value={form.formThemes?.[t.key] ?? ''} placeholder={value} onChange={(e) => setTheme(t.key, e.target.value)} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setTheme(t.key, '')}>Use accent</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
