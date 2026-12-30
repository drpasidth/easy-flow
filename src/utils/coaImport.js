import { ACCOUNT_TYPES, withParents } from '../data/chartOfAccounts.js';

// Minimal CSV parser: handles quoted fields, "" escapes, commas and CRLF line endings.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/^\uFEFF/, ''); // strip BOM from Excel exports
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

// Account codes: 4 digits ("1110") or the Express format with a 2-digit suffix ("1110-00").
const CODE_RE = /^\d{4}(-\d{2})?$/;

const HEADER_ALIASES = {
  code: ['code', 'account code', 'รหัส', 'รหัสบัญชี', 'เลขที่บัญชี'],
  nameTh: ['nameth', 'name_th', 'name (th)', 'ชื่อบัญชี', 'ชื่อบัญชี (ไทย)', 'ชื่อ', 'ชื่อ (ไทย)'],
  nameEn: ['nameen', 'name_en', 'name (en)', 'account name', 'english', 'ชื่อบัญชี (eng)', 'account name (english)'],
  type: ['type', 'หมวด', 'หมวดบัญชี', 'account type'],
  parentCode: ['parent', 'parentcode', 'parent_code', 'parent code', 'parent account', 'บัญชีแม่', 'รหัสบัญชีแม่', 'บัญชีคุม'],
};

// Express "หมวด" column holds the account group, not the type name.
const EXPRESS_GROUPS = { 'ส/ท': 'asset', 'หนี้สิน': 'liability', 'ทุน': 'equity', 'รายได้': 'revenue', 'คชจ.': 'expense' };

const norm = (s) => String(s || '').trim().toLowerCase();

// Which column holds each field. If the first row is not a header, the default order is:
// code, nameTh, nameEn, type, parentCode.
function detectColumns(first) {
  const cells = first.map(norm);
  const found = {};
  Object.entries(HEADER_ALIASES).forEach(([field, aliases]) => {
    const idx = cells.findIndex((c) => aliases.includes(c));
    if (idx >= 0) found[field] = idx;
  });
  const isHeader = found.code !== undefined && found.nameTh !== undefined;
  return isHeader ? { columns: found, hasHeader: true }
    : { columns: { code: 0, nameTh: 1, nameEn: 2, type: 3, parentCode: 4 }, hasHeader: false };
}

// Accepts "asset", "Asset", "สินทรัพย์ (Asset)", Express groups ("คชจ.") etc.
// Falls back to the code's first digit.
function parseType(value, code) {
  const group = EXPRESS_GROUPS[String(value || '').trim()];
  if (group) return group;
  const v = norm(value);
  if (v) {
    const key = Object.keys(ACCOUNT_TYPES).find((k) => v === k || v.includes(k) || ACCOUNT_TYPES[k].toLowerCase().includes(v));
    if (key) return key;
  }
  return { 1: 'asset', 2: 'liability', 3: 'equity', 4: 'revenue', 5: 'expense', 6: 'expense' }[String(code)[0]] || '';
}

// Turns table rows (array of arrays, first row may be a header) into account records.
// Used for CSV text and for Excel sheets. Returns { accounts, errors }.
export function parseAccountsRows(rawRows) {
  const rows = (rawRows || [])
    .map((r) => (r || []).map((c) => String(c ?? '')))
    .filter((r) => r.some((c) => c.trim() !== ''));
  if (rows.length === 0) return { accounts: [], errors: ['ไม่พบข้อมูลในไฟล์'] };

  const { columns, hasHeader } = detectColumns(rows[0]);
  const body = hasHeader ? rows.slice(1) : rows;
  const get = (r, field) => (columns[field] !== undefined ? String(r[columns[field]] ?? '').trim() : '');

  const accounts = [];
  const errors = [];
  const seen = new Set();
  body.forEach((r, i) => {
    const lineNo = (hasHeader ? i + 2 : i + 1);
    const code = get(r, 'code');
    const nameTh = get(r, 'nameTh');
    if (!CODE_RE.test(code)) { errors.push(`บรรทัด ${lineNo}: รหัสบัญชี "${code}" ต้องเป็นตัวเลข 4 หลัก (เช่น 1110) หรือรูปแบบ Express (เช่น 1110-00)`); return; }
    if (!nameTh) { errors.push(`บรรทัด ${lineNo}: ไม่มีชื่อบัญชี (ไทย)`); return; }
    if (seen.has(code)) { errors.push(`บรรทัด ${lineNo}: รหัส ${code} ซ้ำในไฟล์`); return; }
    seen.add(code);
    const type = parseType(get(r, 'type'), code);
    accounts.push({
      code,
      nameTh,
      nameEn: get(r, 'nameEn'),
      type,
      parentCode: get(r, 'parentCode'),
    });
  });
  return { accounts, errors };
}

// Turns CSV text into account records. Returns { accounts, errors } where errors list the bad lines.
export function parseAccountsCsv(text) {
  return parseAccountsRows(parseCsv(text));
}

// Adds imported accounts to the existing chart. Same code = update name/type/parent (sales role is kept).
// Parents and header flags are recalculated for the whole chart.
export function mergeAccounts(existing, incoming) {
  const byCode = new Map(existing.map((a) => [String(a.code), a]));
  let added = 0;
  let updated = 0;
  incoming.forEach((acc) => {
    const prev = byCode.get(acc.code);
    if (prev) {
      updated++;
      byCode.set(acc.code, { ...prev, ...acc, salesRole: prev.salesRole });
    } else {
      added++;
      byCode.set(acc.code, { ...acc, postable: true, header: false });
    }
  });
  const merged = withParents([...byCode.values()].sort((a, b) => String(a.code).localeCompare(String(b.code))));
  return { merged, added, updated };
}
