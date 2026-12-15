// Builds the default chart of accounts for a new tenant from chart_of_accounts.csv.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../src/utils/coaImport.js';
import { withParents } from '../src/data/chartOfAccounts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.join(__dirname, '..', 'chart_of_accounts.csv');

// The CSV uses "cogs" for cost of sales; the app groups it under expense.
const TYPE_MAP = { asset: 'asset', liability: 'liability', equity: 'equity', revenue: 'revenue', expense: 'expense', cogs: 'expense' };

// Sales posting finds these accounts by role (see src/data/chartOfAccounts.js).
const SALES_ROLES = {
  1110: 'AR', // ลูกหนี้การค้า
  2120: 'OUTPUT_VAT', // ภาษีมูลค่าเพิ่มขาย
  2205: 'ADVANCE', // เงินมัดจำจากลูกค้า
  4101: 'REVENUE', // รายได้จากการขายสินค้า
  4110: 'DISCOUNT', // ส่วนลดการค้าให้ลูกค้า (Dr)
  4111: 'RETURN', // สินค้าที่ลูกค้าส่งคืน (Dr)
  5101: 'COGS', // ต้นทุนสินค้าขาย
};

export function buildDefaultChart() {
  const [header, ...body] = parseCsv(fs.readFileSync(CSV_PATH, 'utf8'));
  const col = (name) => header.findIndex((h) => h.trim().toLowerCase() === name);
  const iCode = col('code');
  const iName = col('name');
  const iType = col('type');
  const iParent = col('parent');
  const iOpening = col('opening_balance');
  if ([iCode, iName, iType].includes(-1)) throw new Error('chart_of_accounts.csv: missing code, name or type column');

  const accounts = body.map((r, i) => {
    const code = (r[iCode] || '').trim();
    const type = TYPE_MAP[(r[iType] || '').trim().toLowerCase()];
    if (!code || !type) throw new Error(`chart_of_accounts.csv line ${i + 2}: invalid code or type "${code}"`);
    // Two-digit parents such as "11" mean the group 1100.
    const rawParent = iParent >= 0 ? (r[iParent] || '').trim() : '';
    const parentCode = /^\d{2}$/.test(rawParent) ? `${rawParent}00` : rawParent;
    const acc = {
      code,
      nameTh: (r[iName] || '').trim(),
      nameEn: '',
      type,
      parentCode,
      openingBalance: Number(iOpening >= 0 ? r[iOpening] : 0) || 0,
    };
    if (SALES_ROLES[code]) acc.salesRole = SALES_ROLES[code];
    return acc;
  });
  return withParents(accounts);
}
