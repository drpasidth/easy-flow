// RD Prep import files for ภ.พ.30 (กรมสรรพากร).
// Format follows biz-flow/accounting/exports.py:
//   - plain text, fields separated by "|", first line = column names
//   - UTF-8 with BOM, CRLF line endings
//   - dates split into day / month / Buddhist year (พ.ศ.)
//   - branch: 5 digits, head office = 00000
// Files produced:
//   vat_summary_rd_prep.txt      -> สรุปยอด ภ.พ.30 (import in RD Prep as the main return)
//   rdprep_sales_vat_*.txt       -> ใบแนบภาษีขาย
//   rdprep_purchase_vat_*.txt    -> ใบแนบภาษีซื้อ
import { vatTotals } from './vatReport';

const DELIM = '|';
const CRLF = '\r\n';
const BOM = '\uFEFF';

export const RD_PREP_SALES_HEADERS = [
  'ลำดับที่', 'วัน', 'เดือน', 'ปี', 'เลขที่ใบกำกับภาษี', 'ชื่อผู้ซื้อสินค้า/ผู้รับบริการ',
  'เลขประจำตัวผู้เสียภาษี', 'สาขา', 'มูลค่าสินค้าหรือบริการ', 'ภาษีขาย',
];

export const RD_PREP_PURCHASE_HEADERS = [
  'ลำดับที่', 'วัน', 'เดือน', 'ปี', 'เลขที่ใบกำกับภาษี', 'ชื่อผู้ขายสินค้า/ผู้ให้บริการ',
  'เลขประจำตัวผู้เสียภาษี', 'สาขา', 'มูลค่าสินค้าหรือบริการ', 'ภาษีซื้อ',
];

export const RD_PREP_SUMMARY_HEADERS = [
  'ประเภทรายการ', 'เลขประจำตัวผู้เสียภาษี', 'สาขาที่', 'เดือนที่ยื่น', 'ปีพ.ศ.',
  'ยอดขายในเดือนนี้', 'ยอดขายที่เสียภาษีในอัตราร้อยละ 0', 'ภาษีชำระเกินยกมา', 'ยอดขายที่ต้องเสียภาษี',
  'ภาษีขายเดือนนี้', 'ยอดซื้อ', 'ภาษีซื้อเดือนนี้', 'ภาษีต้องชำระ', 'ภาษีชำระเกิน',
  'เงินเพิ่ม', 'เบี้ยปรับ', 'ยอดชำระจริง',
];

const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const money = (n) => r2(n).toFixed(2);

// 5-digit branch code; empty or all zeros = head office 00000.
export function formatBranch(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return '00000';
  return digits.padStart(5, '0').slice(-5);
}

// Tax ID field may hold 13 digits, or 13 digits + 5-digit branch (e.g. "1234567890123 00001").
export function splitTaxIdAndBranch(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 18) return { taxId: digits.slice(0, 13), branch: formatBranch(digits.slice(13, 18)) };
  if (digits.length >= 13) return { taxId: digits.slice(0, 13), branch: '00000' };
  return { taxId: digits, branch: '00000' };
}

// YYYY-MM-DD -> [day, month, Buddhist year]
function dateParts(iso) {
  const [y, m, d] = String(iso || '').slice(0, 10).split('-');
  if (!y || !m || !d) return ['', '', ''];
  return [d, m, String(Number(y) + 543)];
}

const cleanText = (s) => String(s ?? '').replace(/[|\r\n]/g, ' ').trim();

function join(lines) {
  return BOM + lines.map((l) => l.join(DELIM)).join(CRLF) + CRLF;
}

// ใบแนบภาษีขาย / ภาษีซื้อ. rows come from outputVatRows / inputVatRows (vatReport.js).
export function buildRdPrepVatDetail(rows, kind) {
  const headers = kind === 'output' ? RD_PREP_SALES_HEADERS : RD_PREP_PURCHASE_HEADERS;
  const records = rows.map((r, i) => {
    const { taxId, branch } = splitTaxIdAndBranch(r.taxId);
    const [day, month, year] = dateParts(r.date);
    return [
      String(i + 1), day, month, year,
      cleanText(r.docNo),
      cleanText(r.name),
      taxId,
      branch,
      money(r.base),
      money(r.vat),
    ];
  });
  return join([headers, ...records]);
}

// vat_summary_rd_prep.txt: summary of ภ.พ.30 items 1-9 for the tax month.
// summary = pp30Summary(...) result (company, period, salesRows, purchaseRows).
// excessBf = ภาษีชำระเกินยกมาจากเดือนก่อน (ข้อ 3). easy-flow does not track it yet, so pass 0 unless known.
export function buildRdPrepSummary(summary, excessBf = 0) {
  const zero = 0;
  const { company, period } = summary;
  const sales = vatTotals(summary.salesRows);
  const purchase = vatTotals(summary.purchaseRows);
  const salesThisMonth = r2(sales.base);
  const salesZeroRated = zero;                       // ข้อ 2: not tracked, 0
  const bf = Math.max(0, r2(excessBf));              // ข้อ 3
  const taxableSales = Math.max(0, r2(salesThisMonth - salesZeroRated - bf)); // ข้อ 4
  const net = r2(sales.vat - purchase.vat);
  const payable = net >= 0 ? net : 0;                // ข้อ 8
  const excess = net < 0 ? r2(-net) : 0;             // ข้อ 9
  const { taxId, branch } = splitTaxIdAndBranch(company?.taxId);

  const record = [
    '1', taxId, branch,
    String(period.month).padStart(2, '0'), String(period.year + 543),
    money(salesThisMonth), money(salesZeroRated), money(bf), money(taxableSales),
    money(sales.vat), money(purchase.base), money(purchase.vat),
    money(payable), money(excess), money(0), money(0),
    money(payable), // ยอดชำระจริง
  ];
  return join([RD_PREP_SUMMARY_HEADERS, record]);
}

// Triggers a browser download of a text file.
export function downloadRdPrepFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
