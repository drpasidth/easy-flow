// Thai standard chart of accounts (ผังบัญชีมาตรฐานไทย, 5 หมวด 1xxx–6xxx).
// Codes follow the common Thai template. Review with your accountant before use.

export const ACCOUNT_TYPES = {
  asset: 'สินทรัพย์ (Asset)',
  liability: 'หนี้สิน (Liability)',
  equity: 'ส่วนของผู้ถือหุ้น (Equity)',
  revenue: 'รายได้ (Revenue)',
  expense: 'ค่าใช้จ่าย (Expense)',
};

// Normal balance: asset & expense = debit, others = credit.
export const isDebitNormal = (type) => type === 'asset' || type === 'expense';

// Roles an account plays in sales activities.
export const SALES_ROLE_LABELS = {
  AR: 'ลูกหนี้การค้า (Dr)',
  REVENUE: 'รายได้จากการขาย (Cr)',
  DISCOUNT: 'ส่วนลดการค้า (Dr)',
  OUTPUT_VAT: 'ภาษีขาย (Cr)',
  RETURN: 'รับคืนสินค้า (Dr)',
  ADVANCE: 'รับล่วงหน้าจากลูกค้า (Cr)',
  COGS: 'ต้นทุนขาย (Dr)',
};

import { DEFAULT_COA } from './defaultCoa.js';

const h = (code, nameTh, nameEn, type) => ({ code, nameTh, nameEn, type, header: true, postable: false });
const a = (code, nameTh, nameEn, type, extra = {}) => ({ code, nameTh, nameEn, type, header: false, postable: true, ...extra });

const STANDARD_COA_ROWS = [
  h('1000', 'สินทรัพย์', 'Assets', 'asset'),
  h('1100', 'สินทรัพย์หมุนเวียน', 'Current assets', 'asset'),
  a('1110', 'เงินสด', 'Cash on hand', 'asset'),
  a('1120', 'เงินฝากธนาคาร', 'Cash at bank', 'asset'),
  a('1130', 'ลูกหนี้การค้า', 'Trade receivables', 'asset', { salesRole: 'AR' }),
  a('1140', 'ลูกหนี้อื่น', 'Other receivables', 'asset'),
  a('1150', 'สินค้าคงเหลือ', 'Inventories', 'asset'),
  a('1160', 'ภาษีซื้อ', 'Input VAT', 'asset'),
  a('1170', 'ภาษีหัก ณ ที่จ่ายล่วงหน้า', 'Withholding tax receivable', 'asset'),
  h('1200', 'สินทรัพย์ไม่หมุนเวียน', 'Non-current assets', 'asset'),
  a('1210', 'ที่ดิน อาคารและอุปกรณ์', 'Property, plant and equipment', 'asset'),
  a('1290', 'ค่าเสื่อมราคาสะสม', 'Accumulated depreciation', 'asset'),

  h('2000', 'หนี้สิน', 'Liabilities', 'liability'),
  h('2100', 'หนี้สินหมุนเวียน', 'Current liabilities', 'liability'),
  a('2110', 'เจ้าหนี้การค้า', 'Trade payables', 'liability'),
  a('2120', 'ค่าใช้จ่ายค้างจ่าย', 'Accrued expenses', 'liability'),
  a('2150', 'ภาษีขาย', 'Output VAT', 'liability', { salesRole: 'OUTPUT_VAT' }),
  a('2160', 'ภาษีหัก ณ ที่จ่ายค้างจ่าย', 'Withholding tax payable', 'liability'),
  a('2170', 'รับล่วงหน้าจากลูกค้า', 'Customer advances', 'liability', { salesRole: 'ADVANCE' }),

  h('3000', 'ส่วนของผู้ถือหุ้น', 'Equity', 'equity'),
  a('3100', 'ทุนจดทะเบียน', 'Registered capital', 'equity'),
  a('3200', 'กำไรสะสม', 'Retained earnings', 'equity'),

  h('4000', 'รายได้', 'Revenue', 'revenue'),
  h('4100', 'รายได้จากการขาย', 'Sales revenue', 'revenue'),
  a('4110', 'ขายสินค้า', 'Sales of goods', 'revenue', { salesRole: 'REVENUE' }),
  a('4120', 'ให้บริการ', 'Service revenue', 'revenue'),
  h('4200', 'ส่วนลดและรายการหักจากรายได้', 'Sales deductions', 'revenue'),
  a('4210', 'ส่วนลดการค้า', 'Trade discount', 'revenue', { salesRole: 'DISCOUNT' }),
  a('4220', 'ส่วนลดเงินสด', 'Cash discount', 'revenue'),
  a('4230', 'รับคืนสินค้า', 'Sales returns', 'revenue', { salesRole: 'RETURN' }),
  h('4900', 'รายได้อื่น', 'Other income', 'revenue'),
  a('4910', 'ดอกเบี้ยรับ', 'Interest income', 'revenue'),

  h('5000', 'ต้นทุนขาย', 'Cost of sales', 'expense'),
  a('5110', 'ต้นทุนสินค้าที่ขาย', 'Cost of goods sold', 'expense', { salesRole: 'COGS' }),

  h('6000', 'ค่าใช้จ่าย', 'Expenses', 'expense'),
  h('6100', 'ค่าใช้จ่ายในการขาย', 'Selling expenses', 'expense'),
  a('6110', 'ค่าขนส่ง', 'Freight', 'expense'),
  a('6120', 'ค่าคอมมิชชั่นขาย', 'Sales commission', 'expense'),
  h('6200', 'ค่าใช้จ่ายในการบริหาร', 'Administrative expenses', 'expense'),
  a('6210', 'เงินเดือนและค่าจ้าง', 'Salaries and wages', 'expense'),
  a('6220', 'ค่าเช่า', 'Rent', 'expense'),
  a('6300', 'ค่าเสื่อมราคา', 'Depreciation', 'expense'),
  a('6400', 'ดอกเบี้ยจ่าย', 'Interest expense', 'expense'),
];

// Parent account of a code. The parent is the nearest header above it:
// 1110 -> 1100 -> 1000, 4110 -> 4100 -> 4000, 5110 -> 5000 (no 5100 header).
// Returns null for a top-level (x000) account.
export function resolveParentCode(code, allCodes) {
  const n = Number(code);
  if (!Number.isInteger(n) || String(code).length !== 4) return null;
  const set = new Set(allCodes);
  const sub = Math.floor(n / 100) * 100; // xx00
  const top = Math.floor(n / 1000) * 1000; // x000
  if (sub !== n && set.has(String(sub))) return String(sub);
  if (top !== n && set.has(String(top))) return String(top);
  return null;
}

// Sets parentCode on every account and marks as header any account that has children.
// Used for the standard chart, for accounts loaded from the database and for imports.
export function withParents(accounts) {
  const codes = accounts.map((x) => String(x.code));
  const withParent = accounts.map((acc) => {
    const explicit = acc.parentCode && codes.includes(String(acc.parentCode)) ? String(acc.parentCode) : '';
    return { ...acc, parentCode: explicit || resolveParentCode(acc.code, codes) || '' };
  });
  const parents = new Set(withParent.map((x) => x.parentCode).filter(Boolean));
  return withParent.map((acc) => {
    const isHeader = parents.has(String(acc.code));
    return { ...acc, header: isHeader, postable: !isHeader };
  });
}

// The default chart is the current chart of accounts (src/data/defaultCoa.js), with zero opening balances.
// STANDARD_COA_ROWS above is kept only as the earlier template and is no longer used.
export const STANDARD_COA = withParents(DEFAULT_COA);

// Which accounts sales activities post to (shown on the Chart of Accounts page).
export const SALES_POSTING_RULES = [
  {
    activity: 'ใบสั่งขาย (Sales Order)',
    note: 'ไม่บันทึกบัญชี (เป็นเอกสารจองสินค้า)',
    lines: [],
  },
  {
    activity: 'ใบกำกับภาษี / ใบแจ้งหนี้ (Post จากใบสั่งขาย)',
    note: 'บันทึกเมื่อกด "Post to journal" ที่ใบสั่งขาย',
    lines: [
      { code: '1110', side: 'Dr', desc: 'ยอดรวมสุทธิรวมภาษี' },
      { code: '4210', side: 'Dr', desc: 'ส่วนลดการค้า (ถ้ามี)' },
      { code: '4001', side: 'Cr', desc: 'มูลค่าสินค้าก่อนภาษี + ส่วนลด' },
      { code: '2150', side: 'Cr', desc: 'ภาษีมูลค่าเพิ่ม (ถ้ามี)' },
    ],
  },
  {
    activity: 'ใบส่งของ (Delivery Note)',
    note: 'ไม่บันทึกรายได้ ต้นทุนขาย (Dr 5110 / Cr 1150) ยังไม่รองรับ',
    lines: [],
  },
  {
    activity: 'รับชำระเงินจากลูกค้า',
    note: 'Dr 1110/1120, Cr 1130 ยังไม่รองรับในแอปนี้',
    lines: [],
  },
];

// Build balanced journal lines for a posted sales order.
// so.total = amount receivable (incl. VAT), so.vat = output VAT, so.discount = discount amount.
// Invoice posting rule:
//   Dr ลูกหนี้การค้า 1110        (total incl. VAT)
//   Dr ส่วนลดการค้า 4210         (discount, if any)
//   Cr รายได้จากการขาย 4001      (sales before discount, excl. VAT)
//   Cr ภาษีขาย 2150              (VAT, if any)
// Each account is found by its Sales role first, then by its exact name (postable accounts only).
// Accounts are looked up by code first (the chart's salesRole tags can be stale), then by role, then by name.
const SALES_ACCOUNTS = {
  AR: { code: '1110', name: 'ลูกหนี้การค้า', label: 'ลูกหนี้การค้า (1110)' },
  REVENUE: { code: '4001', name: 'รายได้จากการขาย', label: 'รายได้จากการขาย (4001)' },
  DISCOUNT: { code: '4210', name: 'ส่วนลดการค้า', label: 'ส่วนลดการค้า (4210)' },
  OUTPUT_VAT: { code: '2150', name: 'ภาษีขาย', label: 'ภาษีขาย (2150)' },
};

export const buildSalesJournalLines = (so, accounts = STANDARD_COA) => {
  const total = Number(so.total || 0);
  const vat = Number(so.vat || 0);
  const discount = Number(so.discount || 0);
  const base = total - vat; // net of VAT, after discount

  const findAccount = (role) => {
    const postable = accounts.filter((a) => a.postable !== false && !a.header);
    return (
      postable.find((a) => String(a.code) === SALES_ACCOUNTS[role].code) ||
      postable.find((a) => a.salesRole === role) ||
      postable.find((a) => a.nameTh === SALES_ACCOUNTS[role].name)
    );
  };
  const needed = ['AR', 'REVENUE'];
  if (discount > 0) needed.push('DISCOUNT');
  if (vat > 0) needed.push('OUTPUT_VAT');
  const found = Object.fromEntries(needed.map((r) => [r, findAccount(r)]));
  const missing = needed.filter((r) => !found[r]);
  if (missing.length) {
    throw new Error(`ไม่พบบัญชีที่ใช้บันทึกการขาย: ${missing.map((r) => SALES_ACCOUNTS[r].label).join(', ')} — กรุณาตรวจผังบัญชี (Chart of Accounts) ให้มีบัญชีชื่อดังกล่าวที่ลงรายการได้ หรือกำหนด Sales role`);
  }

  const lines = [{ acc: found.AR, debit: total, credit: 0 }];
  if (discount > 0) lines.push({ acc: found.DISCOUNT, debit: discount, credit: 0 });
  lines.push({ acc: found.REVENUE, debit: 0, credit: base + discount });
  if (vat > 0) lines.push({ acc: found.OUTPUT_VAT, debit: 0, credit: vat });
  // Round to satoang (2 decimals) so floating-point noise never reaches the journal.
  const round2 = (n) => Math.round(n * 100) / 100;
  return lines.map((l) => ({ code: String(l.acc.code), debit: round2(l.debit), credit: round2(l.credit), name: l.acc.nameTh || '' }));
};

// Payable -> JV (payment made to supplier). Default (codes from chart_of_accounts.csv):
//   Dr 2101 เจ้าหนี้การค้า              (bill balance)
//   Cr 1102 เงินฝากธนาคาร (cash/bank)   (amount paid; user can change to 1101 เงินสด etc.)
export const PAYMENT_DEFAULTS = { AP: '2101', BANK: '1102' };
export const buildPaymentJournalLines = (bill, accounts = STANDARD_COA) => {
  const round2 = (n) => Math.round(n * 100) / 100;
  const amount = round2(Number(bill.balance) || 0);
  return [
    { code: PAYMENT_DEFAULTS.AP, debit: amount, credit: 0 },
    { code: PAYMENT_DEFAULTS.BANK, debit: 0, credit: amount },
  ];
};

// Receipt -> JV (payment received):
//   Dr Cash or bank account (amount received), Dr expense accounts for deductions (bank fee etc.),
//   Cr Accounts receivable (settled amount = received + deductions).
export const buildReceiptJournalLines = (rc, accounts = STANDARD_COA) => {
  const round2 = (n) => Math.round(n * 100) / 100;
  const postable = accounts.filter((a) => a.postable !== false && !a.header);
  const ar = postable.find((a) => String(a.code) === SALES_ACCOUNTS.AR.code)
    || postable.find((a) => a.salesRole === 'AR')
    || postable.find((a) => a.nameTh === SALES_ACCOUNTS.AR.name);
  if (!ar) throw new Error(`ไม่พบบัญชีที่ใช้บันทึกการรับชำระ: ${SALES_ACCOUNTS.AR.label} — กรุณาตรวจผังบัญชี`);
  const deposit = postable.find((a) => String(a.code) === String(rc.accountCode));
  if (!deposit) throw new Error('ไม่พบบัญชีเงินสด/เงินฝากของใบเสร็จนี้ — กรุณาเลือกบัญชีในใบเสร็จ');

  const deductions = (rc.deductions || []).filter((d) => Number(d.amount) > 0);
  const dedTotal = deductions.reduce((s, d) => s + Number(d.amount), 0);
  const received = rc.receivedAmount == null ? Number(rc.total || 0) - dedTotal : Number(rc.receivedAmount);
  const settled = round2(received + dedTotal);

  const lines = [{ code: String(deposit.code), name: deposit.nameTh || '', debit: round2(received), credit: 0 }];
  deductions.forEach((d) => {
    const acc = postable.find((a) => String(a.code) === String(d.accountCode));
    lines.push({ code: String(d.accountCode), name: acc?.nameTh || d.accountName || '', debit: round2(Number(d.amount)), credit: 0 });
  });
  lines.push({ code: String(ar.code), name: ar.nameTh || '', debit: 0, credit: settled });
  return lines;
};
