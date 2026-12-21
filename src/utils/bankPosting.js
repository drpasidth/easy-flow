// Bank accounts for transfers (โอนเงิน) come from the chart of accounts: postable asset accounts
// in the 11xx range whose name is a bank deposit (cash on hand is excluded).
// The bank account number is read from the account name, e.g. "เงินฝากธนาคารกสิกรไทย-ออมทรัพย์ 049-1-37192-7".
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ACCOUNT_NO_PATTERN = /\d{3}-\d-\d{5}-\d/;

export function bankAccountOptions(accounts = []) {
  return accounts
    .filter((a) => a.postable !== false && !a.header && a.type === 'asset'
      && /^11\d\d$/.test(String(a.code))
      && /ธนาคาร|เงินฝาก|bank|deposit/i.test(`${a.nameTh || ''} ${a.nameEn || ''}`))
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
      return { code: String(a.code), name, bankName, accountNo, label: accountNo ? `${bankName} ${accountNo}` : name };
    });
}

// Find a postable account by code; throw a readable error if the chart does not have it.
function requireAccount(accounts, code, purpose) {
  const a = accounts.find((x) => x.postable !== false && !x.header && String(x.code) === String(code));
  if (!a) throw new Error(`ไม่พบบัญชี ${code} (${purpose}) ในผังบัญชี กรุณาตรวจ Chart of Accounts`);
  return { code: String(a.code), name: a.nameTh || a.nameEn || '' };
}

// Payment order (transfer): Dr 2101 เจ้าหนี้การค้า (gross), Cr bank (net paid), Cr 2160 ภาษีหัก ณ ที่จ่ายค้างจ่าย (WHT).
export function buildPaymentOrderLines(order, bankCode, accounts = []) {
  const gross = round2(order.gross);
  const wht = round2(order.wht);
  const net = round2(gross - wht);
  const lines = [{ ...requireAccount(accounts, '2101', 'เจ้าหนี้การค้า'), debit: gross, credit: 0 }];
  lines.push({ ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: 0, credit: net });
  if (wht > 0) lines.push({ ...requireAccount(accounts, '2160', 'ภาษีหัก ณ ที่จ่ายค้างจ่าย'), debit: 0, credit: wht });
  return lines;
}

// Credit account for each receipt type (the other side of the bank debit).
export const RECEIPT_CREDIT_CODES = {
  customer: { code: '1110', purpose: 'ลูกหนี้การค้า' },
  retention_refund: { code: '1113', purpose: 'ลูกหนี้อื่น' },
  other_refund: { code: '1113', purpose: 'ลูกหนี้อื่น' },
};

// Receipt (transfer): Dr bank (amount), Cr receivable depending on the receipt type.
export function buildIncomeReceiptLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_CODES[rec.type];
  if (!credit) throw new Error('ไม่รู้จักประเภทการรับเงิน');
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireAccount(accounts, credit.code, credit.purpose), debit: 0, credit: amount },
  ];
}

// Receipt (cheque) on save: Dr 1112 ตั๋วเงินรับ, Cr receivable depending on the receipt type (customer: 1110 ลูกหนี้การค้า).
export function buildChequeReceivedLines(rec, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_CODES[rec.type];
  if (!credit) throw new Error('ไม่รู้จักประเภทการรับเงิน');
  return [
    { ...requireAccount(accounts, '1112', 'ตั๋วเงินรับ'), debit: amount, credit: 0 },
    { ...requireAccount(accounts, credit.code, credit.purpose), debit: 0, credit: amount },
  ];
}

// Cheque from Create Receipt, cleared with no earlier receive JV: Dr bank (selected account), Cr receivable by receipt type.
export function buildChequeClearedToReceivableLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  const credit = RECEIPT_CREDIT_CODES[rec.type] || RECEIPT_CREDIT_CODES.customer;
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireAccount(accounts, credit.code, credit.purpose), debit: 0, credit: amount },
  ];
}

// Cheque cleared (เช็คผ่าน): Dr bank (selected account), Cr 1112 ตั๋วเงินรับ.
export function buildChequeClearedLines(rec, bankCode, accounts = []) {
  const amount = round2(rec.amount);
  return [
    { ...requireAccount(accounts, bankCode, 'เงินฝากธนาคาร'), debit: amount, credit: 0 },
    { ...requireAccount(accounts, '1112', 'ตั๋วเงินรับ'), debit: 0, credit: amount },
  ];
}
