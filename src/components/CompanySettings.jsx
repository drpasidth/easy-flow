import React, { useEffect, useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import { DOC_THEMES, getDocThemeColor } from '../utils/docTheme';
import { DOC_PREFIX_TYPES, PREFIX_PATTERN, DOC_START_MAX, DOC_NUMBER_MODES, docPrefix, parseDocStart, docNumberMode } from '../utils/docNumbers';
import { setSuperuserCreds } from '../utils/superuserAuth';
import { PREPRINT_FIELD_GROUPS, PREPRINT_FIELDS, PREPRINT_LAYOUT, getLayoutValue } from '../utils/preprintInvoiceLayout';
import { normalizeProductUnits, MAX_PRODUCT_UNITS, MAX_PRODUCT_UNIT_LENGTH } from '../utils/productUnits';
import StartNewBusiness from './StartNewBusiness';

// Email parameters: only the superuser can change these (the server enforces it too).
const EMAIL_FIELDS = ['senderName', 'senderEmail', 'replyTo', 'ccEmail', 'smtpHost', 'smtpPort', 'smtpSecurity', 'smtpUser', 'smtpPassword'];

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

// Print layouts shown as thumbnails (images in public/layout-thumbs).
const PRINT_LAYOUT_OPTIONS = [
  { key: 'v3', label: 'Modern (v3)', desc: 'Centered header, logo, inline totals', src: '/layout-thumbs/v3.svg' },
  { key: 'v1', label: 'Classic (v1)', desc: 'Side by side, customer cards, signatures', src: '/layout-thumbs/v1.svg' },
];
const PRINT_LAYOUT_DOCS = [
  { key: 'quotationLayout', label: 'Quotation', fallback: 'v3' },
  { key: 'invoiceLayout', label: 'Invoice', fallback: 'v3' },
  { key: 'receiptLayout', label: 'Receipt', fallback: 'v3' },
  { key: 'creditNoteLayout', label: 'Credit Note', fallback: 'v3' },
  { key: 'debitNoteLayout', label: 'Debit Note', fallback: 'v3' },
  { key: 'salesOrderLayout', label: 'Sales Order', fallback: 'v3' },
  { key: 'purchaseOrderLayout', label: 'Purchase Order', fallback: 'v1' },
  { key: 'deliveryNoteLayout', label: 'Delivery Note', fallback: 'v1' },
];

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

export default function CompanySettings({ company, defaultCompany, onSave, isSuperuser = false, superuserName = '', countBudgetYearRecords, onResetBudgetYear, isTenantAdmin = false, currentUsername = '' }) {
  const [form, setForm] = useState(company);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  // Inline "create budget year" form: null when closed.
  const [newBudget, setNewBudget] = useState(null);
  const [newBudgetError, setNewBudgetError] = useState('');
  const budgetList = getBudgetYears(form);
  const activeBudget = activeBudgetOf(form);
  // Product units: the list shown as a dropdown on products and transaction forms.
  const productUnits = normalizeProductUnits(form.productUnits);
  const [newUnit, setNewUnit] = useState('');

  const addProductUnit = () => {
    const name = newUnit.trim();
    if (!name) return setError('กรุณากรอกชื่อหน่วยสินค้า');
    if (name.length > MAX_PRODUCT_UNIT_LENGTH) return setError(`ชื่อหน่วยยาวไม่เกิน ${MAX_PRODUCT_UNIT_LENGTH} ตัวอักษร`);
    if (productUnits.some((u) => u.toLowerCase() === name.toLowerCase())) return setError(`หน่วย "${name}" มีอยู่แล้ว`);
    if (productUnits.length >= MAX_PRODUCT_UNITS) return setError(`เพิ่มหน่วยได้ไม่เกิน ${MAX_PRODUCT_UNITS} หน่วย`);
    setError('');
    setMessage('');
    setForm((prev) => ({ ...prev, productUnits: [...productUnits, name] }));
    setNewUnit('');
  };

  const removeProductUnit = (name) => {
    setMessage('');
    setForm((prev) => ({ ...prev, productUnits: productUnits.filter((u) => u !== name) }));
  };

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

  // True when this save changes an email parameter compared with the saved company settings.
  const emailChanged = () => EMAIL_FIELDS.some((k) => {
    if (k === 'smtpPassword') return String(form.smtpPassword || '').trim() !== '';
    const current = k === 'smtpSecurity' ? (form[k] || 'starttls') : form[k];
    const saved = k === 'smtpSecurity' ? (company?.[k] || 'starttls') : company?.[k];
    return String(current ?? '').trim() !== String(saved ?? '').trim();
  });

  // Superuser only: an email change is saved after the superuser's username and password are checked.
  // Returns true when the email parameters may be saved.
  const confirmEmailChange = async () => {
    if (!emailChanged()) return true;
    if (!isSuperuser) { setError('Only the superuser can change email settings.'); return false; }
    const username = window.prompt('Email settings change: enter the superuser username', superuserName || '');
    if (username === null) { setError('Email settings were not changed.'); return false; }
    const password = window.prompt('Enter the superuser password');
    if (password === null) { setError('Email settings were not changed.'); return false; }
    const res = await fetch('/api/superuser/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });
    if (!res.ok) { setError('Superuser username or password is incorrect. Email settings were not changed.'); return false; }
    setSuperuserCreds({ username: username.trim(), password });
    return true;
  };

  const handleSave = async () => {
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
    // Document number prefixes: blank = default. Must be valid and unique across all document types.
    const docPrefixes = {};
    const docStartNumbers = {};
    // Only manual types are stored; missing = auto.
    const docNumberModes = {};
    for (const t of DOC_PREFIX_TYPES) {
      if (docNumberMode(form, t.key) === 'manual') docNumberModes[t.key] = 'manual';
    }
    const usedPrefixes = new Map();
    for (const t of DOC_PREFIX_TYPES) {
      const value = String(form.docPrefixes?.[t.key] || '').trim().toUpperCase();
      if (value && !PREFIX_PATTERN.test(value)) return setError(`Prefix ของ ${t.label} ใช้ได้เฉพาะ A-Z, 0-9, "-" และยาวไม่เกิน 10 ตัว`);
      if (value) docPrefixes[t.key] = value;
      const rawStart = String(form.docStartNumbers?.[t.key] ?? '').trim();
      if (rawStart !== '') {
        const start = parseDocStart(rawStart);
        if (start === null) return setError(`เลขเริ่มต้นของ ${t.label} ต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง ${DOC_START_MAX}`);
        docStartNumbers[t.key] = start;
      }
      const effective = docPrefix({ docPrefixes }, t.key);
      if (usedPrefixes.has(effective)) return setError(`Prefix "${effective}" ของ ${t.label} ซ้ำกับ ${usedPrefixes.get(effective)}`);
      usedPrefixes.set(effective, t.label);
    }
    if (productUnits.length === 0) return setError('กรุณาตั้งหน่วยสินค้าอย่างน้อย 1 หน่วย');
    const activeBudget = activeBudgetOf(form);
    const vat = Number(form.vatRate);
    if (form.vatRate === '' || Number.isNaN(vat) || vat < 0) return setError('อัตราภาษีมูลค่าเพิ่มต้องเป็นตัวเลข');

    // Pre-printed invoice form coordinates: only values the user typed are kept (mm).
    const preprintLayout = {};
    for (const f of PREPRINT_FIELDS) {
      const raw = form.preprintLayout?.[f.key];
      if (raw === undefined || raw === null || String(raw).trim() === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n)) return setError(`ตำแหน่ง "${f.label}" (${f.key}) ต้องเป็นตัวเลข`);
      preprintLayout[f.key] = n;
    }

    setError('');
    const emailOk = await confirmEmailChange();
    onSave({
      ...form,
      docStartNumbers,
      docNumberModes,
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
      productUnits,
      preprintLayout,
      docPrefixes,
      // Budget years: full list plus the active one (also kept in budgetYear / budgetYearStartMonth).
      budgetYears: budgetList.map(({ year, startMonth }) => ({ year, startMonth: String(Number(startMonth)) })),
      activeBudgetYear: activeBudget.key,
      budgetYear: activeBudget.year,
      budgetYearStartMonth: String(Number(activeBudget.startMonth)),
      // Email change not confirmed: keep the saved email parameters.
      ...(emailOk ? {} : Object.fromEntries(EMAIL_FIELDS.map((k) => [k, company?.[k]]))),
    });
    setMessage(emailOk ? 'บันทึกข้อมูลบริษัทแล้ว' : 'บันทึกข้อมูลบริษัทแล้ว (การตั้งค่าอีเมลไม่ได้เปลี่ยน)');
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
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Product Units (หน่วยสินค้า)</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Units shown as a dropdown on products, quotations, invoices, credit/debit notes, purchase orders, sales orders and delivery notes.
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <div className="col" style={{ maxWidth: 280 }}>
            <label>New unit name</label>
            <input
              type="text"
              value={newUnit}
              maxLength={MAX_PRODUCT_UNIT_LENGTH}
              placeholder="เช่น ถุง, ม้วน, คู่"
              onChange={(e) => setNewUnit(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addProductUnit(); } }}
            />
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={addProductUnit}>+ Add unit</button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {productUnits.map((u) => (
            <span key={u} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #cbd5e1', borderRadius: 999, padding: '4px 6px 4px 12px' }}>
              {u}
              <button
                type="button"
                aria-label={`Remove ${u}`}
                onClick={() => removeProductUnit(u)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626', fontSize: 16, lineHeight: 1 }}
              >×</button>
            </span>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Email Settings</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Used when sending Purchase Orders and Quotations to customers and vendors.
          {!isSuperuser && <div style={{ color: '#b45309', marginTop: 4 }}>Only the superuser can change these email settings.</div>}
        </div>
        <fieldset disabled={!isSuperuser} style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}>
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
            <input type="password" autoComplete="new-password" placeholder={form.smtpPasswordSet ? 'Saved - leave blank to keep' : ''} value={form.smtpPassword || ''} onChange={(e) => set('smtpPassword', e.target.value)} />
          </div>
        </div>
        </fieldset>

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
          <div className="card-title">Pre-printed Invoice Form Position (ตำแหน่งฟอร์มพรีพริ้นท์)</div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => { setMessage(''); setForm((prev) => ({ ...prev, preprintLayout: {} })); }}
            disabled={Object.keys(form.preprintLayout || {}).length === 0}
          >
            Reset positions to default
          </button>
        </div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Distance in millimetres from the top-left corner of the A4 sheet. Empty = built-in default (shown in brackets).
          Use a small change (0.5 mm) and test-print on blank paper. Click Save Company to apply to Print on pre-printed form.
        </div>
        {PREPRINT_FIELD_GROUPS.map((group) => (
          <div key={group.title} style={{ marginBottom: '1rem' }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>{group.title}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 }}>
              {group.fields.map((f) => {
                const def = getLayoutValue(PREPRINT_LAYOUT, f.key);
                const value = form.preprintLayout?.[f.key];
                return (
                  <div className="col" key={f.key}>
                    <label style={{ fontSize: 13 }}>
                      {f.label} <span style={{ color: '#94a3b8' }}>({def})</span>
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder={String(def)}
                      value={value ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setMessage('');
                        setForm((prev) => {
                          const next = { ...(prev.preprintLayout || {}) };
                          if (v === '') delete next[f.key];
                          else next[f.key] = v;
                          return { ...prev, preprintLayout: next };
                        });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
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

      {isTenantAdmin && <StartNewBusiness username={currentUsername} />}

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
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Stock Settings</div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={!!form.allowNegativeStock}
            onChange={(e) => set('allowNegativeStock', e.target.checked)}
          />
          สต็อกติดลบได้ (Allow negative stock)
        </label>
        <div className="meta-line" style={{ marginTop: '0.5rem' }}>
          Off (default): an issue cannot be more than the stock on hand. On: an issue is allowed even when stock is not enough,
          and the balance goes negative. Transfers between locations still need enough stock.
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-title" style={{ marginBottom: '0.5rem' }}>Document Numbering</div>
        <div className="meta-line" style={{ marginBottom: '1rem' }}>
          Prefix and starting number for each document type. The first new document gets the starting number
          (blank = 1), and each following document increases by 1, e.g. QT00100, QT00101, ...
          Leave the prefix blank to use the default shown. Applies to new documents only; existing numbers are not changed.
          If a higher number is already used, the next number goes after it so no number is repeated.
          Prefix: letters, digits and "-", up to 10 characters.
          <br />
          Numbering: <b>Auto</b> = the system assigns the number. <b>Manual</b> = the user types the number when creating
          the document; a number already used by another document of the same type is refused.
        </div>
        <div className="row-2">
          {DOC_PREFIX_TYPES.map((t) => (
            <div className="col" key={t.key} style={{ marginBottom: '0.75rem' }}>
              <label>{t.label} Numbering</label>
              <select
                value={docNumberMode(form, t.key)}
                onChange={(e) => {
                  setMessage('');
                  const value = e.target.value;
                  setForm((prev) => ({ ...prev, docNumberModes: { ...(prev.docNumberModes || {}), [t.key]: value } }));
                }}
                style={{ marginBottom: '0.5rem' }}
              >
                {DOC_NUMBER_MODES.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
              </select>
              <label>{t.label} Prefix</label>
              <input
                type="text"
                maxLength={10}
                value={form.docPrefixes?.[t.key] ?? ''}
                placeholder={t.fallback}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase();
                  setMessage('');
                  setForm((prev) => ({ ...prev, docPrefixes: { ...(prev.docPrefixes || {}), [t.key]: value } }));
                }}
              />
              <label style={{ marginTop: '0.5rem', display: 'block' }}>{t.label} Starting Number</label>
              <input
                type="number"
                min="1"
                max={DOC_START_MAX}
                step="1"
                value={form.docStartNumbers?.[t.key] ?? ''}
                placeholder="1"
                onChange={(e) => {
                  setMessage('');
                  setForm((prev) => ({ ...prev, docStartNumbers: { ...(prev.docStartNumbers || {}), [t.key]: e.target.value } }));
                }}
              />
              <div className="meta-line">
                Next number: {docPrefix(form, t.key)}{String(parseDocStart(form.docStartNumbers?.[t.key]) ?? 1).padStart(5, '0')}
              </div>
            </div>
          ))}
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
          {PRINT_LAYOUT_DOCS.map(({ key, label, fallback }) => {
            const current = form[key] || fallback;
            return (
              <div key={key}>
                <label>{label} Layout</label>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  {PRINT_LAYOUT_OPTIONS.map((opt) => {
                    const selected = current === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => set(key, opt.key)}
                        style={{
                          flex: 1,
                          padding: 6,
                          borderRadius: 8,
                          cursor: 'pointer',
                          background: 'transparent',
                          color: 'inherit',
                          textAlign: 'center',
                          border: `2px solid ${selected ? (form.accentColor || '#7c3aed') : 'var(--border, #d1d5db)'}`,
                        }}
                      >
                        <img src={opt.src} alt={`${opt.label} layout`} style={{ width: '100%', display: 'block', borderRadius: 4 }} />
                        <div style={{ fontSize: 13, marginTop: 6, fontWeight: selected ? 600 : 400 }}>
                          {opt.label}{selected ? ' ✓' : ''}
                        </div>
                        <div className="meta-line">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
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
