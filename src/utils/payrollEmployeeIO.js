// Import / export of payroll employees (Settings > Payroll Settings) as Excel (.xlsx) or CSV.
// Columns use Thai headers so the file opens cleanly in Excel. The first row must be the header.
import * as XLSX from 'xlsx';

export const EMPLOYEE_COLUMNS = [
  { key: 'code', label: 'รหัสพนักงาน', aliases: ['รหัส', 'รหัสพนักงาน', 'code', 'employee code'] },
  { key: 'name', label: 'ชื่อ-นามสกุล', aliases: ['ชื่อ-นามสกุล', 'ชื่อนามสกุล', 'ชื่อ', 'name', 'full name'] },
  { key: 'idCard', label: 'เลขบัตรประชาชน', aliases: ['เลขบัตรประชาชน', 'เลขบัตร', 'id card', 'idcard', 'national id'] },
  { key: 'position', label: 'ตำแหน่ง', aliases: ['ตำแหน่ง', 'position'] },
  { key: 'payType', label: 'ประเภท (รายเดือน/รายวัน)', aliases: ['ประเภท', 'ประเภท (รายเดือน/รายวัน)', 'pay type', 'paytype'] },
  { key: 'rate', label: 'อัตราค่าจ้าง (บาท)', aliases: ['อัตราค่าจ้าง', 'อัตราค่าจ้าง (บาท)', 'เงินเดือน', 'rate', 'salary'] },
  { key: 'startDate', label: 'วันที่เริ่มงาน (YYYY-MM-DD)', aliases: ['วันที่เริ่มงาน', 'วันที่เริ่มงาน (yyyy-mm-dd)', 'start date', 'startdate'] },
  { key: 'socialSecurity', label: 'ประกันสังคม (Y/N)', aliases: ['ประกันสังคม', 'ประกันสังคม (y/n)', 'social security'] },
  { key: 'spouse', label: 'คู่สมรส (Y/N)', aliases: ['คู่สมรส', 'คู่สมรส (y/n)', 'spouse'] },
  { key: 'children', label: 'จำนวนบุตร', aliases: ['บุตร', 'จำนวนบุตร', 'children'] },
  { key: 'parents', label: 'จำนวนบิดามารดา', aliases: ['บิดามารดา', 'จำนวนบิดามารดา', 'parents'] },
  { key: 'otherDeductionYear', label: 'หักอื่นๆ ต่อปี (บาท)', aliases: ['หักอื่นๆ ต่อปี', 'หักอื่นๆ ต่อปี (บาท)', 'other deduction year'] },
  { key: 'status', label: 'สถานะ (ทำงาน/ลาออก)', aliases: ['สถานะ', 'สถานะ (ทำงาน/ลาออก)', 'status'] },
];

const norm = (s) => String(s ?? '').trim().toLowerCase();
const TRUE_WORDS = ['y', 'yes', 'true', '1', 'ใช่', 'มี', '✓', '/', 'x'];

const toYesNo = (v) => TRUE_WORDS.includes(norm(v));
const toNumber = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : NaN;
};
const pad = (n) => String(n).padStart(2, '0');

// Accepts 2026-06-30, 30/06/2026 (CE or Buddhist year) and returns YYYY-MM-DD, or '' when empty.
function toIsoDate(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) {
    let y = Number(m[3]);
    if (y > 2400) y -= 543;
    return `${y}-${pad(m[2])}-${pad(m[1])}`;
  }
  return null; // unreadable
}

const yn = (b) => (b ? 'Y' : 'N');

export function employeesToRows(employees = []) {
  const header = EMPLOYEE_COLUMNS.map((c) => c.label);
  const body = employees
    .slice()
    .sort((a, b) => String(a.code).localeCompare(String(b.code)))
    .map((e) => [
      e.code || '',
      e.name || '',
      e.idCard || '',
      e.position || '',
      e.payType === 'daily' ? 'รายวัน' : 'รายเดือน',
      Number(e.rate) || 0,
      e.startDate || '',
      yn(e.socialSecurity),
      yn(e.spouse),
      Number(e.children) || 0,
      Number(e.parents) || 0,
      Number(e.otherDeductionYear) || 0,
      e.active === false ? 'ลาออก' : 'ทำงาน',
    ]);
  return [header, ...body];
}

// Excel and CSV download. Pass an empty list to get a blank template.
export function exportEmployees(employees, fileBase = 'payroll-employees', format = 'xlsx') {
  const rows = employeesToRows(employees);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  // ID card numbers must stay text (no scientific notation or lost leading zeros).
  const idCol = EMPLOYEE_COLUMNS.findIndex((c) => c.key === 'idCard');
  rows.forEach((_, r) => {
    if (r === 0) return;
    const cell = ws[XLSX.utils.encode_cell({ r, c: idCol })];
    if (cell && cell.v !== '') { cell.t = 's'; cell.v = String(cell.v); cell.z = '@'; }
  });
  ws['!cols'] = EMPLOYEE_COLUMNS.map((c) => ({ wch: Math.max(12, c.label.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Employees');
  if (format === 'csv') {
    XLSX.writeFile(wb, `${fileBase}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
  }
}

// Reads the first sheet of an Excel workbook (ArrayBuffer) or CSV text into a 2D array of strings.
export function readSpreadsheet(file) {
  return file.arrayBuffer().then((buf) => {
    const wb = XLSX.read(buf, { type: 'array', cellDates: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false, blankrows: false });
  });
}

// Maps header cells to field keys. Returns null when the header row is not recognised.
function detectColumns(headerRow) {
  const cells = headerRow.map(norm);
  const map = {};
  EMPLOYEE_COLUMNS.forEach((col) => {
    const idx = cells.findIndex((c) => col.aliases.map(norm).includes(c));
    if (idx >= 0) map[col.key] = idx;
  });
  return map.name !== undefined && map.code !== undefined ? map : null;
}

// Validates rows (first row = header). Returns { records, errors } where records are employee objects
// without id (id is assigned when merged). Bad rows are skipped and reported with their line number.
export function parseEmployeeRows(rawRows) {
  const rows = (rawRows || [])
    .map((r) => (r || []).map((c) => String(c ?? '')))
    .filter((r) => r.some((c) => c.trim() !== ''));
  if (rows.length === 0) return { records: [], errors: ['ไม่พบข้อมูลในไฟล์'] };
  const map = detectColumns(rows[0]);
  if (!map) return { records: [], errors: ['ไม่พบหัวคอลัมน์ "รหัสพนักงาน" และ "ชื่อ-นามสกุล" ในแถวแรก กรุณาใช้ไฟล์จากปุ่มส่งออกหรือแม่แบบ'] };

  const get = (r, key) => (map[key] !== undefined ? String(r[map[key]] ?? '').trim() : '');
  const records = [];
  const errors = [];
  const seenCodes = new Set();

  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const name = get(r, 'name');
    if (!name) { errors.push(`บรรทัด ${line}: ไม่มีชื่อ-นามสกุล`); return; }
    const rateRaw = get(r, 'rate');
    const rate = toNumber(rateRaw);
    if (!(rate > 0)) { errors.push(`บรรทัด ${line} (${name}): อัตราค่าจ้างต้องมากกว่า 0`); return; }
    const idCard = get(r, 'idCard').replace(/[\s-]/g, '');
    if (idCard && !/^\d{13}$/.test(idCard)) { errors.push(`บรรทัด ${line} (${name}): เลขบัตรประชาชนต้องมี 13 หลัก`); return; }
    const startDate = toIsoDate(get(r, 'startDate'));
    if (startDate === null) { errors.push(`บรรทัด ${line} (${name}): วันที่เริ่มงานต้องเป็น YYYY-MM-DD หรือ DD/MM/YYYY`); return; }
    const code = get(r, 'code');
    if (code) {
      if (seenCodes.has(code)) { errors.push(`บรรทัด ${line}: รหัส ${code} ซ้ำในไฟล์`); return; }
      seenCodes.add(code);
    }
    const payTypeRaw = norm(get(r, 'payType'));
    const payType = payTypeRaw === 'รายวัน' || payTypeRaw === 'daily' ? 'daily' : 'monthly';
    const children = toNumber(get(r, 'children'));
    const parents = toNumber(get(r, 'parents'));
    const other = toNumber(get(r, 'otherDeductionYear'));
    const statusRaw = norm(get(r, 'status'));
    records.push({
      code,
      name,
      idCard,
      position: get(r, 'position'),
      payType,
      rate,
      startDate: startDate || new Date().toISOString().slice(0, 10),
      socialSecurity: map.socialSecurity === undefined ? true : toYesNo(get(r, 'socialSecurity')),
      spouse: toYesNo(get(r, 'spouse')),
      children: Number.isFinite(children) && children > 0 ? Math.floor(children) : 0,
      parents: Number.isFinite(parents) && parents > 0 ? Math.floor(parents) : 0,
      otherDeductionYear: Number.isFinite(other) && other > 0 ? other : 0,
      active: !(statusRaw === 'ลาออก' || statusRaw === 'inactive' || statusRaw === 'no'),
    });
  });
  return { records, errors };
}

// Merges imported records into the current list. Same code = update (keeps the id); no code or new code = add.
// Codes for new rows without a code are generated as EMP01, EMP02, ... (skipping codes already in use).
export function mergeEmployees(existing, records) {
  const list = existing.slice();
  const byCode = new Map(list.filter((e) => e.code).map((e) => [String(e.code), e]));
  // Reserve every code in use, including codes that appear in this file, so generated codes never collide.
  const used = new Set([...list.map((e) => String(e.code)), ...records.map((r) => String(r.code || ''))]);
  let n = list.length + 1;
  const nextCode = () => {
    while (used.has(`EMP${pad(n)}`)) n += 1;
    const code = `EMP${pad(n)}`;
    used.add(code);
    return code;
  };
  let added = 0;
  let updated = 0;
  const stamp = Date.now();
  records.forEach((rec, i) => {
    const prev = rec.code ? byCode.get(rec.code) : null;
    if (prev) {
      const idx = list.findIndex((e) => e.id === prev.id);
      // Blank optional cells keep the existing value, so a partial file does not erase ID card or position.
      list[idx] = {
        ...prev,
        ...rec,
        id: prev.id,
        code: prev.code,
        idCard: rec.idCard || prev.idCard || '',
        position: rec.position || prev.position || '',
      };
      updated += 1;
    } else {
      const code = rec.code || nextCode();
      const item = { ...rec, code, id: `${stamp}-${i}` };
      list.push(item);
      byCode.set(code, item);
      added += 1;
    }
  });
  return { merged: list, added, updated };
}
