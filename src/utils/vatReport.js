// VAT reports (รายงานภาษีขาย / รายงานภาษีซื้อ).
// Output VAT (ภาษีขาย) comes from invoices and credit/debit notes.
//   - credit note reduces output VAT (sign -1), debit note increases it (sign +1).
// Input VAT (ภาษีซื้อ) comes from posted purchase bills (accountPayables), which store the VAT of each purchase.
// Dates are YYYY-MM-DD strings. Cancelled documents are excluded.
import * as XLSX from 'xlsx';

const num = (v) => Number(v || 0);
const r2 = (n) => Math.round(n * 100) / 100;
const dateOnly = (d) => (d ? String(d).slice(0, 10) : '');
const inRange = (d, from, to) => !!d && d >= from && d <= to;

// Amount before VAT = total - VAT. Works for VAT exclusive and inclusive documents.
const baseOf = (total, vat) => r2(num(total) - num(vat));

// Rows for the output VAT report, oldest first.
export function outputVatRows({ invoices = [], creditDebitNotes = [], from, to }) {
  const rows = [];
  for (const inv of invoices) {
    if (inv.status === 'cancelled') continue;
    const date = dateOnly(inv.invdate);
    if (!inRange(date, from, to)) continue;
    rows.push({
      date, docType: 'Invoice', docNo: inv.no || '', name: inv.customerName || '', taxId: inv.customerTaxId || '',
      base: baseOf(inv.total, inv.vat), vat: r2(num(inv.vat)),
    });
  }
  for (const cn of creditDebitNotes) {
    if (cn.status === 'cancelled') continue;
    const date = dateOnly(cn.date);
    if (!inRange(date, from, to)) continue;
    const sign = cn.type === 'credit' ? -1 : 1;
    rows.push({
      date, docType: cn.type === 'credit' ? 'Credit Note' : 'Debit Note', docNo: cn.no || '',
      name: cn.customerName || '', taxId: cn.customerTaxId || '',
      base: r2(baseOf(cn.total, cn.vat) * sign), vat: r2(num(cn.vat) * sign),
    });
  }
  return rows.sort((a, b) => (a.date + a.docNo).localeCompare(b.date + b.docNo));
}

// Rows for the input VAT report, from posted purchase bills. contacts is used to look up the supplier tax ID.
export function inputVatRows({ bills = [], contacts = [], from, to }) {
  const byId = new Map(contacts.map((c) => [String(c.id), c]));
  return bills
    .filter((b) => inRange(dateOnly(b.billDate), from, to))
    .map((b) => {
      const vendor = byId.get(String(b.supplierId));
      return {
        date: dateOnly(b.billDate),
        docType: 'Purchase',
        docNo: b.billNo || b.jvNo || '',
        name: b.supplierName || vendor?.name || '',
        taxId: vendor?.taxId || '',
        base: baseOf(b.amount, b.vat),
        vat: r2(num(b.vat)),
      };
    })
    .sort((a, b) => (a.date + a.docNo).localeCompare(b.date + b.docNo));
}

export function vatTotals(rows) {
  return rows.reduce(
    (s, r) => ({ count: s.count + 1, base: r2(s.base + r.base), vat: r2(s.vat + r.vat) }),
    { count: 0, base: 0, vat: 0 },
  );
}

const TITLES = {
  output: { title: 'Output VAT Report (รายงานภาษีขาย)', sheet: 'Output VAT', file: 'output-vat' },
  input: { title: 'Input VAT Report (รายงานภาษีซื้อ)', sheet: 'Input VAT', file: 'input-vat' },
};

// Excel file with the rows and a total line.
export function exportVatReportExcel({ kind, rows, from, to }) {
  const meta = TITLES[kind];
  const t = vatTotals(rows);
  const header = ['Date', 'Document Type', 'Document No.', 'Name', 'Tax ID', 'Amount excl. VAT', 'VAT'];
  const body = rows.map((r) => [r.date, r.docType, r.docNo, r.name, r.taxId, r.base, r.vat]);
  const ws = XLSX.utils.aoa_to_sheet([
    [meta.title],
    [`Period: ${from} to ${to}`],
    [],
    header,
    ...body,
    ['Total', '', '', '', '', t.base, t.vat],
  ]);
  ws['!cols'] = [12, 16, 18, 36, 16, 18, 14].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, meta.sheet);
  XLSX.writeFile(wb, `${meta.file}_${from}_${to}.xlsx`);
}

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Printable A4 landscape form (รายงานภาษีขาย / ภาษีซื้อ). Opens a new window and the browser's
// print dialog; choose "Save as PDF" as the destination to get a PDF file.
export function printVatReportPdf({ kind, rows, from, to, company = {} }) {
  const meta = TITLES[kind];
  const t = vatTotals(rows);
  const isOutput = kind === 'output';
  const nameLabel = isOutput ? 'ชื่อลูกค้า' : 'ชื่อผู้ขาย';
  const vatLabel = isOutput ? 'ภาษีขาย' : 'ภาษีซื้อ';
  const body = rows.length
    ? rows.map((r, i) => `<tr>
        <td class="c">${i + 1}</td><td>${escHtml(r.date)}</td><td>${escHtml(r.docType)}</td>
        <td>${escHtml(r.docNo || '-')}</td><td>${escHtml(r.name || '-')}</td><td>${escHtml(r.taxId || '-')}</td>
        <td class="r">${fmt(r.base)}</td><td class="r">${fmt(r.vat)}</td></tr>`).join('')
    : '<tr><td colspan="8" class="c">ไม่มีรายการในช่วงวันที่นี้</td></tr>';
  const printedAt = new Date().toLocaleString('th-TH');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(meta.title)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Leelawadee UI', 'Tahoma', sans-serif; font-size: 10pt; color: #000; }
  h1 { font-size: 15pt; margin: 0 0 4px; }
  .company { font-size: 11pt; font-weight: bold; }
  .meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; align-items: flex-end; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 10px; }
  .meta div { line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #000; padding: 3px 4px; vertical-align: top; word-wrap: break-word; }
  th { background: #e5e7eb; font-weight: bold; text-align: center; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  tfoot td { font-weight: bold; background: #f3f4f6; }
  .note { font-size: 9pt; margin-top: 8px; color: #333; }
  .sign { display: flex; justify-content: space-between; margin-top: 36px; }
  .sign div { width: 40%; text-align: center; }
  .sign div span { display: block; border-top: 1px solid #000; margin-top: 36px; padding-top: 4px; }
</style></head><body>
  <div class="meta">
    <div>
      <div class="company">${escHtml(company.name || '—')}</div>
      <div>เลขประจำตัวผู้เสียภาษีอากร: ${escHtml(company.taxId || '—')}</div>
    </div>
    <div style="text-align:center">
      <h1>${isOutput ? 'รายงานภาษีขาย' : 'รายงานภาษีซื้อ'}</h1>
      <div>${isOutput ? 'Output VAT Report' : 'Input VAT Report'}</div>
      <div>ช่วงวันที่ ${escHtml(from)} ถึง ${escHtml(to)}</div>
    </div>
    <div style="text-align:right">
      <div>จำนวนเอกสาร: ${t.count} รายการ</div>
      <div>พิมพ์เมื่อ: ${escHtml(printedAt)}</div>
    </div>
  </div>
  <table>
    <thead><tr>
      <th style="width:6%">ลำดับ</th><th style="width:12%">วันที่</th><th style="width:12%">ประเภทเอกสาร</th>
      <th style="width:14%">เลขที่เอกสาร</th><th style="width:20%">${nameLabel}</th><th style="width:14%">เลขผู้เสียภาษี</th>
      <th style="width:12%">มูลค่าก่อนภาษี (บาท)</th><th style="width:10%">${vatLabel} (บาท)</th>
    </tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr>
      <td colspan="6" class="r">รวมทั้งสิ้น</td><td class="r">${fmt(t.base)}</td><td class="r">${fmt(t.vat)}</td>
    </tr></tfoot>
  </table>
  ${isOutput
    ? '<div class="note">รวมใบกำกับภาษีที่ไม่ถูกยกเลิก ใบลดหนี้แสดงเป็นจำนวนติดลบ ใบเพิ่มหนี้แสดงเป็นจำนวนบวก</div>'
    : '<div class="note">รวมใบซื้อที่บันทึกจากรายการบัญชีซื้อ (ตามวันที่ในใบซื้อ)</div>'}
  <div class="sign">
    <div><span>ผู้จัดทำ</span></div>
    <div><span>ผู้ตรวจสอบ</span></div>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 200); };</script>
</body></html>`;

  const win = window.open('', '_blank');
  if (!win) {
    alert('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต pop-up แล้วลองใหม่');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
