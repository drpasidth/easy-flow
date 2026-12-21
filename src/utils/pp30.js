// ภ.พ.30 monthly VAT return summary (สรุปยอด ภ.พ.30) and its attachment (ใบแนบ ภ.พ.30).
// Uses the same rules as vatReport.js:
//   - output VAT: non-cancelled invoices, credit notes (-1), debit notes (+1)
//   - input VAT: purchase bills (accountPayables) by bill date
//   - base = total - VAT
// Zero-rated (0%) and exempt sales are not tracked by the system yet, so they are reported as 0.00.
import * as XLSX from 'xlsx';
import { outputVatRows, inputVatRows, vatTotals } from './vatReport';

const r2 = (n) => Math.round(n * 100) / 100;
const pad2 = (n) => String(n).padStart(2, '0');

// month: 1-12, year: Gregorian (CE). Returns YYYY-MM-01 and YYYY-MM-last day.
export function monthRange(year, month) {
  const last = new Date(year, month, 0).getDate();
  return { from: `${year}-${pad2(month)}-01`, to: `${year}-${pad2(month)}-${pad2(last)}` };
}

// Builds the ภ.พ.30 figures for one tax month.
export function pp30Summary({ invoices = [], creditDebitNotes = [], bills = [], contacts = [], year, month, company }) {
  const { from, to } = monthRange(year, month);
  const outRows = outputVatRows({ invoices, creditDebitNotes, from, to });
  const inRows = inputVatRows({ bills, contacts, from, to });
  const out = vatTotals(outRows);
  const inp = vatTotals(inRows);
  const taxableSales = out.base;
  const outputVat = out.vat;
  const purchases = inp.base;
  const inputVat = inp.vat;
  const netVat = r2(outputVat - inputVat); // + = pay, - = overpaid (carry forward / refund)
  return {
    company: {
      name: company?.name || '',
      taxId: company?.taxId || '',
    },
    period: { year, month, from, to },
    lines: [
      { key: 'zeroRated', label: 'ยอดขายที่เสียภาษีในอัตราร้อยละ 0', amount: 0 },
      { key: 'exempt', label: 'ยอดขายที่ได้รับยกเว้น', amount: 0 },
      { key: 'taxableSales', label: 'ยอดขายที่ต้องเสียภาษี', amount: taxableSales },
      { key: 'outputVat', label: 'ภาษีขาย', amount: outputVat },
      { key: 'purchases', label: 'ยอดซื้อที่มีสิทธินำภาษีซื้อมาหักในการคำนวณภาษี', amount: purchases },
      { key: 'inputVat', label: 'ภาษีซื้อ', amount: inputVat },
      { key: 'netVat', label: 'ภาษีมูลค่าเพิ่มที่ต้องชำระ (+) / ชำระเกิน (-)', amount: netVat },
    ],
    salesRows: outRows,
    purchaseRows: inRows,
    counts: { sales: out.count, purchases: inp.count },
  };
}

// Attachment rows (ใบแนบ ภ.พ.30): one row per document, branch defaults to head office (00000).
const BRANCH_DEFAULT = '00000';

// Excel file: summary sheet (ยื่นปกติ), plus the sales and purchase attachments for review.
export function exportPp30Excel(summary) {
  const { company, period, lines, salesRows, purchaseRows } = summary;
  const ym = `${period.year}-${pad2(period.month)}`;
  const wb = XLSX.utils.book_new();

  const summaryAoa = [
    ['แบบ ภ.พ.30 — สรุปยอดภาษีมูลค่าเพิ่ม'],
    ['ชื่อผู้ประกอบการ', company.name],
    ['เลขประจำตัวผู้เสียภาษีอากร', company.taxId],
    ['สำหรับเดือนภาษี', `${ym} (ค.ศ.) / พ.ศ. ${period.year + 543}`, `เดือน ${period.month}`],
    ['ยื่นปกติ / ยื่นเพิ่มเติม', 'ยื่นปกติ'],
    [],
    ['รายการ', 'จำนวนเงิน (บาท)'],
    ...lines.map((l) => [l.label, l.amount]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);
  wsSummary['!cols'] = [{ wch: 58 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ภ.พ.30');

  const salesAoa = [
    ['ใบแนบ ภ.พ.30 — รายละเอียดภาษีขาย'],
    ['ลำดับ', 'สนง.ใหญ่/สาขาที่', 'วันที่', 'ประเภทเอกสาร', 'เลขที่เอกสาร', 'ชื่อลูกค้า', 'เลขประจำตัวผู้เสียภาษี', 'ยอดขายที่ต้องเสียภาษี', 'ภาษีขาย'],
    ...salesRows.map((r, i) => [i + 1, BRANCH_DEFAULT, r.date, r.docType, r.docNo, r.name, r.taxId, r.base, r.vat]),
    ['รวม', '', '', '', '', '', '',
      r2(salesRows.reduce((s, r) => s + r.base, 0)),
      r2(salesRows.reduce((s, r) => s + r.vat, 0))],
  ];
  const wsSales = XLSX.utils.aoa_to_sheet(salesAoa);
  wsSales['!cols'] = [6, 14, 12, 14, 18, 36, 18, 18, 14].map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, wsSales, 'ภาษีขาย');

  const purchaseAoa = [
    ['ใบแนบ ภ.พ.30 — รายละเอียดภาษีซื้อ'],
    ['ลำดับ', 'สนง.ใหญ่/สาขาที่', 'วันที่', 'ประเภทเอกสาร', 'เลขที่ใบกำกับภาษี', 'ชื่อผู้ขาย', 'เลขประจำตัวผู้เสียภาษี', 'ยอดซื้อ', 'ภาษีซื้อ'],
    ...purchaseRows.map((r, i) => [i + 1, BRANCH_DEFAULT, r.date, r.docType, r.docNo, r.name, r.taxId, r.base, r.vat]),
    ['รวม', '', '', '', '', '', '',
      r2(purchaseRows.reduce((s, r) => s + r.base, 0)),
      r2(purchaseRows.reduce((s, r) => s + r.vat, 0))],
  ];
  const wsPurchase = XLSX.utils.aoa_to_sheet(purchaseAoa);
  wsPurchase['!cols'] = [6, 14, 12, 14, 22, 36, 18, 18, 14].map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, wsPurchase, 'ภาษีซื้อ');

  XLSX.writeFile(wb, `pp30_${company.taxId || 'company'}_${ym}.xlsx`);
}
