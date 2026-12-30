// Bank accounts for transfers (โอนเงิน) come from the chart of accounts: postable leaf asset accounts
// in the 11xx range whose name is a bank account (cash on hand is excluded).
// Works for the standard chart (NNNN) and the Express chart (NNNN-NN).
// The bank account number is read from the account name, e.g. "เงินฝากธนาคารกสิกรไทย-ออมทรัพย์ 049-1-37192-7".
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ACCOUNT_NO_PATTERN = /\d{3}-\d-\d{5}-\d/;
const BANK_NAME_PATTERN = /ธนาคาร|เงินฝาก|กระแสรายวัน|ออมทรัพย์|bank|deposit/i;
const BANK_CODE_PATTERN = /^11\d\d(-\d\d)?$/;

export function bankAccountOptions(accounts = []) {
  // A parent account (one that other accounts point to) is a group, not a bank account.
  const parentCodes = new Set(accounts.filter((a) => a.parentCode).map((a) => String(a.parentCode)));
  return accounts
    .filter((a) => a.postable !== false && !a.header && a.type === 'asset'
      && BANK_CODE_PATTERN.test(String(a.code))
      && !parentCodes.has(String(a.code))
      && BANK_NAME_PATTERN.test(`${a.nameTh || ''} ${a.nameEn || ''}`))
    .map((a) => {
      const name = a.nameTh || a.nameEn || '';
      const accountNo = (name.match(ACCOUNT_NO_PATTERN) || [''])[0];
      const stripped = name
        .replace(/^เงินฝาก/, '')
        .replace(ACCOUNT_NO_PATTERN, '')
        .replace(/-?(ออมทรัพย์|กระแสรายวัน)\s*$/, '')
        .trim();
      // Use the bank name only when the account name contains one; otherwise show the account name.
      const bankName = /ธนาคาร/.test(stripped) ? stripped : name;
      const label = accountNo && bankName !== name ? `${bankName} ${accountNo}` : name;
      return { code: String(a.code), name, bankName, accountNo, label };
    });
}

// Posting roles. Each role lists its code in the Express chart and in the standard chart.
// The chart in use decides which code is looked up (Express is tried first).
const ROLE_CODES = {
  cash: { express: '1111-00', standard: '1101' },                 // เงินสด
  customerReceivable: { express: '1130-04', standard: '1110' },    // ลูกหนี้การค้า
  otherReceivable: { express: '1130-00', standard: '1113' },       // ลูกหนี้อื่น
  chequeOnHand: { express: '1120-01', standard: '1112' },          // ตั๋วเงินรับ / เช็ครับล่วงหน้า
  tradePayable: { express: '2110-01', standard: '2101' },          // เจ้าหนี้การค้า
  whtPayable: { express: '2142-02', standard: '2160' },            // ภาษีหัก ณ ที่จ่ายค้างจ่าย (ภงด.53)
  payrollWhtPayable: { express: '2142-01', standard: '2160' },     // ภาษีหัก ณ ที่จ่ายค้างจ่าย (ภงด.1)
  ssoPayable: { express: '2141-04', standard: '2123' },            // เงินประกันสังคมรอนำส่ง
  salaryPayable: { express: '2141-01', standard: '2111' },         // เงินเดือนค้างจ่าย
  salaryExpense: { express: '5310-01', standard: '6001' },         // เงินเดือน
};

// Find the account for a role: the Express code if the chart has it, otherwise the standard code.
function requireRole(accounts, role, purpose) {
  const codes = ROLE_CODES[role];
  for (const code of [codes.express, codes.standard]) {
    const a = accounts.find((x) => x.postable !== false && !x.header && String(x.code) === code);
    if (a) return { code: String(a.code), name: a.nameTh || a.nameEn || '' };
  }
  throw new Error(`ไม่พบบัญชี ${purpose} ในผังบัญชี กรุณาตรวจ Chart of Accounts`);
}

// Find a postable account by the code selected in the form (bank); throw a readable error if the chart does not have it.
function requireAccount(accounts, code, purpose) {
  const a = accounts.find((x) => x.postable !== false && !x.header && String(x.code) === String(code));
  if (!a) throw new Error(`ไม่พบบัญชี ${code} (${purpose}) ในผังบัญชี กรุณาตรวจ Chart of Accounts`);
  return { code: String(a.code), name: a.nameTh || a.nameEn || '' };
}

// Payment order (transfer): Dr trade payable (gross), Cr bank (net paid), Cr WHT payable (WHT).
export function buildPaymentOrderLines(order, bankCode, accounts = []) {
  const gross = round2(order.gross);
  const wht = round2(order.wht);
  const net = round2(gross - wht);
  const lines = [{ ...requireRole(accounts, 'tradePayable', 'เจ้าหนี้การค้า'), debit: gross, credit: 0 }];
  lines.push({ ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: 0, credit: net });
  if (wht > 0) lines.push({ ...requireRole(accounts, 'whtPayable', 'ภาษีหัก ณ ที่จ่ายค้างจ่าย'), debit: 0, credit: wht });
  return lines;
}

// Cash account used for payroll when no bank is chosen (Express 1111-00, standard 1101).
export function payrollCashCode(accounts = []) {
  return requireRole(accounts, 'cash', 'เงินสด').code;
}

// Payroll payment for one month: VJ
//   Dr salary expense                    (gross pay)
//   Cr cash or bank                      (net pay)
//   Cr payroll WHT payable               (withholding tax, if any)
//   Cr SSO payable                       (employee social security, if any)
//   Cr salary payable                    (other deductions, if any — still owed to the payee)
export function buildPayrollJournalLines(rows, payCode, accounts = []) {
  const sum = (k) => round2(rows.reduce((s, r) => s + (Number(r[k]) || 0), 0));
  const gross = sum('gross');
  const sso = sum('sso');
  const wht = sum('taxWithheld');
  const other = sum('otherDeduction');
  const net = round2(gross - sso - wht - other);
  if (!(gross > 0)) throw new Error('ยอดเงินได้รวมต้องมากกว่า 0');
  if (net < 0) throw new Error('ยอดสุทธิติดลบ — ตรวจสอบภาษี/ประกันสังคม/หักอื่น ๆ');
  const lines = [{ ...requireRole(accounts, 'salaryExpense', 'เงินเดือนและค่าแรง'), debit: gross, credit: 0 }];
  if (net > 0) lines.push({ ...requireAccount(accounts, payCode, 'เงินสด/เงินฝากธนาคาร'), debit: 0, credit: net });
  if (wht > 0) lines.push({ ...requireRole(accounts, 'payrollWhtPayable', 'ภาษีหัก ณ ที่จ่ายค้างจ่าย'), debit: 0, credit: wht });
  if (sso > 0) lines.push({ ...requireRole(accounts, 'ssoPayable', 'ประกันสังคมค้างจ่าย'), debit: 0, credit: sso });
  if (other > 0) lines.push({ ...requireRole(accounts, 'salaryPayable', 'เงินเดือนค้างจ่าย'), debit: 0, credit: other });
  return { lines, totals: { gross, sso, wht, other, net } };
}

// Credit account for each receipt type (the other side of the bank debit).
export const RECEIPT_CREDIT_ROLES = {
  customer: { role: 'customerReceivable', purpose: 'ลูกหนี้การค้า' },
  retention_refund: { role: 'otherReceivable', purpose: 'ลูกหนี้อื่น' },
  other_refund: { role: 'otherReceivable', purpose: 'ลูกหนี้อื่น' },
};

// Receipt (transfer): Dr bank (amount), Cr receivable depending on the receipt type.
export function buildIncomeReceiptLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_ROLES[rec.type];
  if (!credit) throw new Error('ไม่รู้จักประเภทการรับเงิน');
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireRole(accounts, credit.role, credit.purpose), debit: 0, credit: amount },
  ];
}

// Receipt (cheque) on save: Dr cheque on hand, Cr receivable depending on the receipt type (customer: customer receivable).
export function buildChequeReceivedLines(rec, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_ROLES[rec.type];
  if (!credit) throw new Error('ไม่รู้จักประเภทการรับเงิน');
  return [
    { ...requireRole(accounts, 'chequeOnHand', 'ตั๋วเงินรับ'), debit: amount, credit: 0 },
    { ...requireRole(accounts, credit.role, credit.purpose), debit: 0, credit: amount },
  ];
}

// Cheque from Create Receipt, cleared with no earlier receive JV: Dr bank (selected account), Cr receivable by receipt type.
export function buildChequeClearedToReceivableLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_ROLES[rec.type] || RECEIPT_CREDIT_ROLES.customer;
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireRole(accounts, credit.role, credit.purpose), debit: 0, credit: amount },
  ];
}

// Cheque cleared (เช็คผ่าน): Dr bank (selected account), Cr cheque on hand.
export function buildChequeClearedLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireRole(accounts, 'chequeOnHand', 'ตั๋วเงินรับ'), debit: 0, credit: amount },
  ];
}
