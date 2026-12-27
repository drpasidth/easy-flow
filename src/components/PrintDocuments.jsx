import React, { useState } from 'react';
import { ArrowLeft, Printer, Layout, FileText, Settings } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import DocCopies from './DocCopies';
import { getDocThemeColor } from '../utils/docTheme';
import DocLayoutV3 from './DocLayoutV3';
import './PrintDocuments.css';

// Layout types
export const LAYOUT_TYPES = {
  v1: { label: 'Classic (v1)', description: 'Side-by-side header, customer cards, signature blocks' },
  v3: { label: 'Modern (v3)', description: 'FOOBAR LABS style - centered header, inline totals, logo support' },
};

// Document type configurations for v3 layout
const DOC_TYPE_CONFIG = {
  quotation: { title: 'ใบเสนอราคา', titleEn: 'Quotation', byLabel: 'Quotation by', toLabel: 'Quotation to', badge: 'Quotation', colorKey: 'quotation' },
  invoice: { title: 'ใบกำกับภาษี / ใบแจ้งหนี้', titleEn: 'Tax Invoice / Invoice', byLabel: 'Invoice by', toLabel: 'Invoice to', badge: 'Tax Invoice', colorKey: 'invoice' },
  receipt: { title: 'ใบเสร็จรับเงิน', titleEn: 'Official Receipt', byLabel: 'Receipt by', toLabel: 'Received from', badge: 'Official Receipt', colorKey: 'receipt' },
  credit_note: { title: 'ใบลดหนี้', titleEn: 'Credit Note', byLabel: 'Credit Note by', toLabel: 'Credit Note to', badge: 'Credit Note', colorKey: 'credit_debit_note' },
  debit_note: { title: 'ใบเพิ่มหนี้', titleEn: 'Debit Note', byLabel: 'Debit Note by', toLabel: 'Debit Note to', badge: 'Debit Note', colorKey: 'credit_debit_note' },
  purchase_order: { title: 'ใบสั่งซื้อ', titleEn: 'Purchase Order', byLabel: 'Order by', toLabel: 'Supplier', badge: 'Purchase Order', colorKey: 'purchase_order' },
  sales_order: { title: 'ใบสั่งขาย', titleEn: 'Sales Order', byLabel: 'Sales Order by', toLabel: 'Customer', badge: 'Sales Order', colorKey: 'quotation' },
  delivery_note: { title: 'ใบส่งของ', titleEn: 'Delivery Note', byLabel: 'Delivered by', toLabel: 'Delivered to', badge: 'Delivery Note', colorKey: 'delivery_note' },
};

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Document font: TH SarabunPSK at 16 by default; the print preview lets the user adjust it.
export const DEFAULT_DOC_FONT_SIZE = 16;
export const DOC_FONT_SIZE_MIN = 10;
export const DOC_FONT_SIZE_MAX = 24;

// ============================================
// Print Toolbar (shared)
// ============================================
export function PrintToolbar({ onBack, onPrint, onLayoutChange, currentLayout, showLayoutSelector = true }) {
  return (
    <div className="print-toolbar no-print">
      <button className="btn btn-outline" onClick={onBack}>
        <ArrowLeft size={18} /> Back
      </button>
      {showLayoutSelector && (
        <div className="layout-selector" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 16px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#666', cursor: 'pointer' }}>
            <Layout size={16} />
            <span>Layout:</span>
            <select
              value={currentLayout}
              onChange={(e) => onLayoutChange(e.target.value)}
              style={{
                padding: '6px 10px',
                border: '1px solid #ddd',
                borderRadius: 6,
                fontSize: 13,
                background: 'white',
                cursor: 'pointer',
              }}
            >
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
          </label>
        </div>
      )}
      <button className="btn btn-success" onClick={onPrint}>
        <Printer size={18} /> Print Document
      </button>
    </div>
  );
}

// ============================================
// V1 Layout Components (Legacy - kept for backward compatibility)
// ============================================
export function DocHeader({ company, customer, title, titleEn, meta, accent, showCopyStamps }) {
  return (
    <div className="doc-header" style={{ borderBottomColor: accent }}>
      <div className="doc-header-left">
        {company.logoImage && (
          <img src={company.logoImage} alt="Company Logo" className="doc-company-logo" />
        )}
        <div className="doc-company">{company.name_th}</div>
        {company.name_en && <div className="doc-company-en">{company.name_en}</div>}
        <div className="doc-address" style={{ whiteSpace: 'pre-line' }}>{company.address_th}</div>
        <div className="doc-tax">เลขประจำตัวผู้เสียภาษี {company.taxId || '-'}</div>
        {company.phone && <div className="doc-tax">โทร. {company.phone}</div>}
        <div className="section-divider"></div>
        <div className="doc-customer-label" style={{ color: accent }}>ลูกค้า</div>
        <div className="doc-customer-name">{customer.name || '-'}</div>
        <div className="doc-customer-addr" style={{ whiteSpace: 'pre-line' }}>{customer.address || '-'}</div>
        <div className="doc-customer-tax">เลขประจำตัวผู้เสียภาษี {customer.taxId || '-'}</div>
      </div>
      <div className="doc-header-right">
        <div className="doc-title" style={{ color: accent }}>{title}</div>
        <div className="doc-title-en">{titleEn}</div>
        {showCopyStamps && (
          <>
            <div className="doc-copy-stamp doc-copy-stamp-original">ต้นฉบับ / Original</div>
            <div className="doc-copy-stamp doc-copy-stamp-copy">สำเนา / Copy</div>
          </>
        )}
        <div className="section-divider"></div>
        {meta.map(([label, value]) => (
          <div className="doc-meta-row" key={label}>
            <span className="doc-meta-label" style={{ color: accent }}>{label}</span>
            <span className="doc-meta-value">{value || '—'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Totals({ rows, accent }) {
  return (
    <div className="print-totals">
      {rows.map(([label, value, bold]) => (
        <div key={label} className={`total-row${bold ? ' total-bold' : ''}`} style={bold ? { borderTopColor: accent } : undefined}>
          <span>{label}</span>
          <span>{value}</span>
        </div>
      ))}
    </div>
  );
}

export function SignatureFooter({ leftName, leftRole, rightName, rightRole, leftExtra }) {
  return (
    <div className="print-footer">
      <div className="signature-block">
        {leftExtra}
        <div className="sig-party">{leftName}</div>
        <div className="sig-line">{leftRole}</div>
        <div className="sig-line">วันที่</div>
      </div>
      <div className="signature-block">
        <div className="sig-party">{rightName}</div>
        <div className="sig-line">{rightRole}</div>
        <div className="sig-line">วันที่</div>
      </div>
    </div>
  );
}

// ============================================
// V1 Print Functions (Legacy)
// ============================================
export function QuotationPrintV1({ qt, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'quotation');
  const vatOn = qt.useVat !== false;
  const inclusive = vatOn && qt.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(qt.subtotal || 0);
  const discount = Number(qt.discountAmount || 0);
  const vat = Number(qt.vat || 0);
  const total = Number(qt.total || 0);
  const discountLabel = qt.discountType === 'percent' ? `ส่วนลด (${qt.discountInput || 0}%)` : 'ส่วนลด';

  const rows = inclusive
    ? [
      ['ราคาเสนอ (รวม VAT)', money(subtotal)],
      ...(discount ? [[discountLabel, money(discount)]] : []),
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ (ราคาเสนอ)', money(total), true],
    ]
    : [
      ['รวมก่อนส่วนลด', money(subtotal)],
      ...(discount ? [[discountLabel, money(discount)]] : []),
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['ยอดรวมสุทธิ', money(total), true],
    ];

  const meta = [
    ['เลขที่เอกสาร', qt.no],
    ['วันที่', qt.qtdate ? formatDateTH(qt.qtdate) : ''],
    ['ใช้ได้ถึง', qt.validUntil ? formatDateTH(qt.validUntil) : '—'],
    ['ชื่อโครงการ', qt.projectName],
    ['พนักงานขาย', qt.salespersonName],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      <DocCopies accent={accent} className="doc-tight">
        <DocHeader
          company={company}
          customer={{ name: qt.customerName, address: qt.customerAddress, taxId: qt.customerTaxId }}
          title="ใบเสนอราคา"
          titleEn="Quotation"
          meta={meta}
          accent={accent}
        />
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(qt.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.unitPrice) : ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.amount) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {qt.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>เงื่อนไขชำระเงิน:</span><br />{qt.paymentTerms}
              </div>
            )}
            {qt.note && <div className="mt-2 text-muted">หมายเหตุ: {qt.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={qt.customerName}
          leftRole="ผู้มีอำนาจลงนาม"
          rightName={company.name_th}
          rightRole="ผู้เสนอราคา"
        />
      </DocCopies>
    </>
  );
}

// ============================================
// GitHub layout (previous version) - Quotation, Invoice, Receipt, Credit/Debit Note
// ============================================
const GH_RC_METHOD_LABELS = { cash: 'เงินสด', transfer: 'โอนเงิน', cheque: 'เช็ค', credit_card: 'บัตรเครดิต' };
const GH_CDN_TYPES = {
  credit: { label: 'Credit Note', th: 'ใบลดหนี้' },
  debit: { label: 'Debit Note', th: 'ใบเพิ่มหนี้' },
};

function ghItemsTable(items, withVatCols = true) {
  return (
    <table className="doc-table">
      <thead>
        <tr>
          <th style={{ width: '5%' }}>#</th>
          <th>รายละเอียด</th>
          <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
          <th style={{ width: '10%' }}>หน่วย</th>
          <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
          <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
        </tr>
      </thead>
      <tbody>
        {(items || []).map((it, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
            <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
            <td>{it.unit || ''}</td>
            <td className="text-end">{withVatCols ? (it.unitPrice ? money(it.unitPrice) : '') : money(it.unitPrice)}</td>
            <td className="text-end">{withVatCols ? (it.unitPrice ? money(it.amount) : '') : money(it.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GhPrintShell({ onBack, onPrint, children }) {
  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      {children}
    </>
  );
}

export function QuotationPrintGH({ qt, company, formatDateTH, onBack, onPrint }) {
  return <QuotationPrintV1 qt={qt} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
}

// Sales order: same look as the quotation, one A4 page per sheet (tighter spacing).
export function SalesOrderPrintGH({ so, company, formatDateTH, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'quotation');
  const vatOn = so.useVat !== false;
  const inclusive = vatOn && so.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(so.subtotal || 0);
  const discount = Number(so.discountAmount ?? so.discount ?? 0);
  const vat = Number(so.vat || 0);
  const total = Number(so.total || 0);
  const discountLabel = so.discountType === 'percent' ? `ส่วนลด (${so.discountInput || 0}%)` : 'ส่วนลด';

  const rows = inclusive
    ? [
      ['ราคารวม (รวม VAT)', money(subtotal)],
      ...(discount ? [[discountLabel, money(discount)]] : []),
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ', money(total), true],
    ]
    : [
      ['รวมก่อนส่วนลด', money(subtotal)],
      ...(discount ? [[discountLabel, money(discount)]] : []),
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['ยอดรวมสุทธิ', money(total), true],
    ];

  const meta = [
    ['เลขที่เอกสาร', so.no],
    ['วันที่', so.sodate ? formatDateTH(so.sodate) : ''],
    ['กำหนดส่งสินค้า', so.expectedDate ? formatDateTH(so.expectedDate) : '—'],
    ['อ้างอิงใบเสนอราคา', so.quotationNo],
    ['ชื่อโครงการ', so.projectName],
    ['พนักงานขาย', so.salespersonName],
  ];

  return (
    <GhPrintShell onBack={onBack} onPrint={onPrint}>
      <DocCopies accent={accent} className="doc-tight doc-tighter">
        <DocHeader
          company={company}
          customer={{ name: so.customerName, address: so.customerAddress, taxId: so.customerTaxId }}
          title="ใบสั่งขาย"
          titleEn="Sales Order"
          meta={meta}
          accent={accent}
        />
        {ghItemsTable(so.items)}
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {so.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>เงื่อนไขชำระเงิน:</span><br />{so.paymentTerms}
              </div>
            )}
            {so.note && <div className="mt-2 text-muted">หมายเหตุ: {so.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={so.customerName}
          leftRole="ผู้สั่งซื้อ"
          rightName={company.name_th}
          rightRole="ผู้ขาย"
        />
      </DocCopies>
    </GhPrintShell>
  );
}

export function InvoicePrintGH({ inv, company, formatDateTH, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'invoice');
  const vatOn = inv.useVat !== false;
  const inclusive = vatOn && inv.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(inv.subtotal || 0);
  const discount = Number(inv.discountAmount || 0);
  const vat = Number(inv.vat || 0);
  const total = Number(inv.total || 0);

  const rows = inclusive
    ? [
      ['ราคารวม (รวม VAT)', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ', money(total), true],
    ]
    : [
      ['รวมก่อนส่วนลด', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['ยอดรวมสุทธิ', money(total), true],
    ];

  const meta = [
    ['เลขที่เอกสาร', inv.no],
    ['วันที่', inv.invdate ? formatDateTH(inv.invdate) : ''],
    ['ครบกำหนด', inv.dueDate ? formatDateTH(inv.dueDate) : '—'],
    ['อ้างอิงใบเสนอราคา', inv.quotationNo],
    ['ชื่อโครงการ', inv.projectName],
    ['พนักงานขาย', inv.salespersonName],
  ];

  return (
    <GhPrintShell onBack={onBack} onPrint={onPrint}>
      <DocCopies accent={accent} className="doc-tight doc-tighter">
        <DocHeader
          company={company}
          customer={{ name: inv.customerName, address: inv.customerAddress, taxId: inv.customerTaxId }}
          title="ใบกำกับภาษี/ใบแจ้งหนี้"
          titleEn="Invoice"
          meta={meta}
          accent={accent}
          showCopyStamps
        />
        {ghItemsTable(inv.items)}
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {inv.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>เงื่อนไขชำระเงิน:</span><br />{inv.paymentTerms}
              </div>
            )}
            {inv.note && <div className="mt-2 text-muted">หมายเหตุ: {inv.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={inv.customerName}
          leftRole="ผู้รับวางบิล"
          rightName={company.name_th}
          rightRole="ผู้ออกใบกำกับภาษี/ใบแจ้งหนี้"
        />
      </DocCopies>
    </GhPrintShell>
  );
}

export function ReceiptPrintGH({ rc, company, formatDateTH, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'receipt');
  const vatRate = company.vatRate || '7.00';
  const vat = Number(rc.vat || 0);
  const total = Number(rc.total || 0);

  const rows = [
    ['รวมเป็นเงิน', money(rc.subtotal)],
    ...(Number(rc.discountAmount || 0) ? [['ส่วนลด', money(rc.discountAmount)]] : []),
    ...(rc.useVat !== false ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    ['จำนวนเงินที่ได้รับชำระ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', rc.no],
    ['วันที่', rc.rcdate ? formatDateTH(rc.rcdate) : ''],
    ['อ้างอิงใบแจ้งหนี้', rc.invoiceNo],
    ['วิธีชำระเงิน', GH_RC_METHOD_LABELS[rc.method] || rc.method],
  ];

  return (
    <GhPrintShell onBack={onBack} onPrint={onPrint}>
      <DocCopies accent={accent} className="doc-tight doc-tighter">
        <DocHeader
          company={company}
          customer={{ name: rc.customerName, address: rc.customerAddress, taxId: rc.customerTaxId }}
          title="ใบเสร็จรับเงิน"
          titleEn="Receipt"
          meta={meta}
          accent={accent}
        />
        {ghItemsTable(rc.items)}
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {rc.note && <div className="mt-2 text-muted">หมายเหตุ: {rc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={rc.customerName}
          leftRole="ผู้จ่ายเงิน"
          rightName={company.name_th}
          rightRole="ผู้รับเงิน"
        />
      </DocCopies>
    </GhPrintShell>
  );
}

export function CreditDebitNotePrintGH({ doc, company, formatDateTH, onBack, onPrint }) {
  const info = GH_CDN_TYPES[doc.type] || GH_CDN_TYPES.credit;
  const accent = getDocThemeColor(company, 'credit_debit_note');
  const vatRate = company.vatRate || '7.00';
  const vatOn = doc.useVat !== false;
  const subtotal = Number(doc.subtotal || 0);
  const vat = Number(doc.vat || 0);
  const total = Number(doc.total || 0);

  const rows = [
    [doc.vatType === 'inclusive' && vatOn ? 'ยอดรวม (ก่อน VAT)' : 'รวมเป็นเงิน', money(doc.vatType === 'inclusive' && vatOn ? total - vat : subtotal)],
    ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    [doc.type === 'debit' ? 'ยอดเพิ่มหนี้สุทธิ' : 'ยอดลดหนี้สุทธิ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', doc.no],
    ['วันที่', doc.date ? formatDateTH(doc.date) : ''],
    ['อ้างอิงใบแจ้งหนี้', doc.invoiceNo],
    ['เหตุผล', doc.reason],
  ];

  return (
    <GhPrintShell onBack={onBack} onPrint={onPrint}>
      <DocCopies accent={accent}>
        <DocHeader
          company={company}
          customer={{ name: doc.customerName, address: doc.customerAddress, taxId: doc.customerTaxId }}
          title={info.th}
          titleEn={info.label}
          meta={meta}
          accent={accent}
        />
        {ghItemsTable(doc.items, false)}
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {doc.note && <div className="mt-2 text-muted">หมายเหตุ: {doc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={doc.customerName}
          leftRole="ผู้รับเอกสาร"
          rightName={company.name_th}
          rightRole={`ผู้ออก${info.th}`}
        />
      </DocCopies>
    </GhPrintShell>
  );
}

// Document types that always use the GitHub layout (v3 is not offered for these)
const GH_LAYOUT_TYPES = ['quotation', 'sales_order', 'invoice', 'receipt', 'credit_note', 'debit_note'];

// ============================================
// Unified Print Wrapper - chooses layout based on setting
// ============================================
function renderWithLayout({ doc, company, docType, formatDateTH, formatCurrency, onBack, onPrint, layout, extra = {} }) {
  if (GH_LAYOUT_TYPES.includes(docType)) {
    switch (docType) {
      case 'quotation':
        return <QuotationPrintGH qt={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
      case 'invoice':
        return <InvoicePrintGH inv={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
      case 'receipt':
        return <ReceiptPrintGH rc={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
      case 'sales_order':
        return <SalesOrderPrintGH so={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
      default:
        return <CreditDebitNotePrintGH doc={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
    }
  }
  if (layout === 'v3') {
    return (
      <DocLayoutV3
        doc={doc}
        company={company}
        docType={docType}
        formatDateTH={formatDateTH}
        formatCurrency={formatCurrency}
        onBack={onBack}
        onPrint={onPrint}
        extra={extra}
      />
    );
  }
  // V1 Legacy layouts
  switch (docType) {
    case 'quotation':
      return <QuotationPrintV1 qt={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
    case 'invoice':
      return <InvoicePrintV1 inv={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
    case 'receipt':
      return <ReceiptPrintV1 rc={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
    case 'credit_note':
      return <CreditDebitNotePrintV1 doc={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
    case 'debit_note':
      return <CreditDebitNotePrintV1 doc={doc} company={company} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
    case 'purchase_order':
      return <PurchaseOrderPrintV1 po={doc} company={company} vendor={extra.vendor} formatDateTH={formatDateTH} onBack={onBack} onPrint={onPrint} />;
    case 'sales_order':
      return <SalesOrderPrintV1 so={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
    case 'delivery_note':
      return <DeliveryNotePrintV1 dn={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
    default:
      return <QuotationPrintV1 qt={doc} company={company} formatDateTH={formatDateTH} formatCurrency={formatCurrency} onBack={onBack} onPrint={onPrint} />;
  }
}

// ============================================
// Print Preview Modal with Layout Selector
// ============================================
export function PrintPreviewModal({
  isOpen,
  onClose,
  doc,
  company,
  docType,
  formatDateTH,
  formatCurrency,
  onPrint,
  extra = {},
  defaultLayout = 'v3',
}) {
  const [layout, setLayout] = useState(defaultLayout);
  const [fontSize, setFontSize] = useState(DEFAULT_DOC_FONT_SIZE);

  if (!isOpen) return null;

  const changeFontSize = (delta) =>
    setFontSize((s) => Math.min(DOC_FONT_SIZE_MAX, Math.max(DOC_FONT_SIZE_MIN, s + delta)));

  const handlePrint = () => {
    onPrint();
    // Give time for print dialog to open before closing
    setTimeout(() => onClose(), 100);
  };

  return (
    <div className="print-preview-modal-overlay" onClick={onClose}>
      <div className="print-preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="print-preview-header no-print">
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
            {DOC_TYPE_CONFIG[docType]?.title || 'Document'} {doc.no}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Layout size={20} style={{ color: '#666' }} />
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value)}
              className="layout-select"
              style={{
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: 6,
                fontSize: 14,
                background: 'white',
                cursor: 'pointer',
              }}
            >
              <option value="v3">Modern (v3) - FOOBAR LABS Style</option>
              <option value="v1">Classic (v1) - Side by Side</option>
            </select>
            <button className="btn btn-outline" onClick={onClose} style={{ padding: '8px 16px' }}>
              <ArrowLeft size={18} /> Close
            </button>
            <button className="btn btn-success" onClick={handlePrint} style={{ padding: '8px 16px' }}>
              <Printer size={18} /> Print
            </button>
          </div>
        </div>
        <div className="print-preview-fontbar no-print">
          <span style={{ fontSize: 14, color: '#374151', fontWeight: 500 }}>Font size (TH SarabunPSK):</span>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => changeFontSize(-1)}
            disabled={fontSize <= DOC_FONT_SIZE_MIN}
            style={{ padding: '4px 12px' }}
            aria-label="Decrease font size"
            title="Decrease font size"
          >
            A−
          </button>
          <span style={{ minWidth: 56, textAlign: 'center', fontSize: 15, fontWeight: 600, color: '#111827' }}>
            {fontSize} pt
          </span>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => changeFontSize(1)}
            disabled={fontSize >= DOC_FONT_SIZE_MAX}
            style={{ padding: '4px 12px' }}
            aria-label="Increase font size"
            title="Increase font size"
          >
            A+
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setFontSize(DEFAULT_DOC_FONT_SIZE)}
            disabled={fontSize === DEFAULT_DOC_FONT_SIZE}
            style={{ padding: '4px 12px' }}
            aria-label="Reset font size"
          >
            Reset to 16
          </button>
        </div>
        <div className="print-preview-content">
          <div
            className="doc-font-scope"
            style={{ fontSize: DEFAULT_DOC_FONT_SIZE, zoom: fontSize / DEFAULT_DOC_FONT_SIZE }}
          >
            {renderWithLayout({ doc, company, docType, formatDateTH, formatCurrency, onBack: onClose, onPrint: handlePrint, layout, extra })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// V1 Legacy Print Functions (Invoice, Receipt, Credit/Debit, PO, SO)
// ============================================
export function InvoicePrintV1({ inv, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'invoice');
  const vatOn = inv.useVat !== false;
  const inclusive = vatOn && inv.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(inv.subtotal || 0);
  const discount = Number(inv.discountAmount || 0);
  const vat = Number(inv.vat || 0);
  const total = Number(inv.total || 0);

  const rows = inclusive
    ? [
      ['ราคารวม (รวม VAT)', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ', money(total), true],
    ]
    : [
      ['รวมก่อนส่วนลด', money(subtotal)],
      ...(discount ? [['ส่วนลด', money(discount)]] : []),
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['ยอดรวมสุทธิ', money(total), true],
    ];

  const meta = [
    ['เลขที่เอกสาร', inv.no],
    ['วันที่', inv.invdate ? formatDateTH(inv.invdate) : ''],
    ['ครบกำหนด', inv.dueDate ? formatDateTH(inv.dueDate) : '—'],
    ['อ้างอิงใบเสนอราคา', inv.quotationNo],
    ['ชื่อโครงการ', inv.projectName],
    ['พนักงานขาย', inv.salespersonName],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      <DocCopies accent={accent} className="doc-tight doc-tighter">
        <DocHeader
          company={company}
          customer={{ name: inv.customerName, address: inv.customerAddress, taxId: inv.customerTaxId }}
          title="ใบกำกับภาษี/ใบแจ้งหนี้"
          titleEn="Invoice"
          meta={meta}
          accent={accent}
          showCopyStamps
        />
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(inv.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.unitPrice) : ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.amount) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {inv.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>เงื่อนไขชำระเงิน:</span><br />{inv.paymentTerms}
              </div>
            )}
            {inv.note && <div className="mt-2 text-muted">หมายเหตุ: {inv.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={inv.customerName}
          leftRole="ผู้รับเอกสาร"
          rightName={company.name_th}
          rightRole="ผู้ออกใบกำกับภาษี"
        />
      </DocCopies>
    </>
  );
}

export function ReceiptPrintV1({ rc, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'receipt');
  const vatRate = company.vatRate || '7.00';
  const vat = Number(rc.vat || 0);
  const total = Number(rc.total || 0);

  const rows = [
    ['รวมเป็นเงิน', money(rc.subtotal)],
    ...(Number(rc.discountAmount || 0) ? [['ส่วนลด', money(rc.discountAmount)]] : []),
    ...(rc.useVat !== false ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    ['จำนวนเงินที่ได้รับชำระ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', rc.no],
    ['วันที่', rc.rcdate ? formatDateTH(rc.rcdate) : ''],
    ['อ้างอิงใบแจ้งหนี้', rc.invoiceNo],
    ['วิธีชำระเงิน', rc.method === 'cash' ? 'เงินสด' : rc.method === 'transfer' ? 'โอนเงิน' : rc.method === 'cheque' ? 'เช็ค' : 'บัตรเครดิต'],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      <DocCopies accent={accent} className="doc-tight doc-tighter">
        <DocHeader
          company={company}
          customer={{ name: rc.customerName, address: rc.customerAddress, taxId: rc.customerTaxId }}
          title="ใบเสร็จรับเงิน"
          titleEn="Receipt"
          meta={meta}
          accent={accent}
        />
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(rc.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.unitPrice) : ''}</td>
                <td className="text-end">{it.unitPrice ? money(it.amount) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {rc.note && <div className="mt-2 text-muted">หมายเหตุ: {rc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={rc.customerName}
          leftRole="ผู้ชำระเงิน"
          rightName={company.name_th}
          rightRole="ผู้รับชำระ / ออกใบเสร็จ"
        />
      </DocCopies>
    </>
  );
}

export function CreditDebitNotePrintV1({ doc, company, formatDateTH, onBack, onPrint }) {
  const isDebit = doc.type === 'debit';
  const accent = getDocThemeColor(company, 'credit_debit_note');
  const vatRate = company.vatRate || '7.00';
  const vatOn = doc.useVat !== false;
  const subtotal = Number(doc.subtotal || 0);
  const vat = Number(doc.vat || 0);
  const total = Number(doc.total || 0);

  const rows = [
    [doc.vatType === 'inclusive' && vatOn ? 'ยอดรวม (ก่อน VAT)' : 'รวมเป็นเงิน', money(doc.vatType === 'inclusive' && vatOn ? total - vat : subtotal)],
    ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
    [isDebit ? 'ยอดเพิ่มหนี้สุทธิ' : 'ยอดลดหนี้สุทธิ', money(total), true],
  ];

  const meta = [
    ['เลขที่เอกสาร', doc.no],
    ['วันที่', doc.date ? formatDateTH(doc.date) : ''],
    ['อ้างอิงใบแจ้งหนี้', doc.invoiceNo],
    ['เหตุผล', doc.reason],
  ];

  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      <DocCopies accent={accent}>
        <DocHeader
          company={company}
          customer={{ name: doc.customerName, address: doc.customerAddress, taxId: doc.customerTaxId }}
          title={isDebit ? 'ใบเพิ่มหนี้' : 'ใบลดหนี้'}
          titleEn={isDebit ? 'Debit Note' : 'Credit Note'}
          meta={meta}
          accent={accent}
        />
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(doc.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{money(it.unitPrice)}</td>
                <td className="text-end">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {doc.note && <div className="mt-2 text-muted">หมายเหตุ: {doc.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter
          leftName={doc.customerName}
          leftRole="ผู้รับเอกสาร"
          rightName={company.name_th}
          rightRole={`ผู้ออก${isDebit ? 'ใบเพิ่มหนี้' : 'ใบลดหนี้'}`}
        />
      </DocCopies>
    </>
  );
}

// Delivery Note V1
export function DeliveryNotePrintV1({ dn, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = getDocThemeColor(company, 'delivery_note');
  return (
    <>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      </div>
      <DocCopies accent={accent} className="doc-tight">
        <DocHeader
          company={company}
          customer={{ name: dn.customerName, address: dn.customerAddress, taxId: dn.customerTaxId }}
          title="ใบส่งของ"
          titleEn="Delivery Note"
          meta={[['เลขที่', dn.no], ['วันที่ส่ง', dn.dndate ? formatDateTH(dn.dndate) : ''], ['ใบสั่งขาย', dn.soNo]]}
          accent={accent}
        />

        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th style={{ width: '12%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '12%' }}>จำนวน</th>
            </tr>
          </thead>
          <tbody>
            {dn.items.map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{it.productName}</td>
                <td>{it.unit}</td>
                <td className="text-end">{it.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="print-footer">
          <div className="signature-block">
            <div className="sig-party">ผู้รับของ</div>
            <div className="sig-line">ลายเซ็น</div>
            <div className="sig-line">วันที่</div>
          </div>
          <div className="signature-block">
            <div className="sig-party">ผู้ส่งของ</div>
            <div className="sig-line">ลายเซ็น</div>
            <div className="sig-line">วันที่</div>
          </div>
        </div>
      </DocCopies>
    </>
  );
}

// Purchase Order V1 (with signature/seal options)
export function PurchaseOrderPrintV1({
  po, company, vendor, formatDateTH, onBack, onPrint, onGeneratePdf, onSendEmail, busy, options = {}, onOptionsChange,
}) {
  const sigReady = !!company.signatureImage;
  const sealReady = !!company.sealImage;
  const toggle = (key) => (e) => onOptionsChange && onOptionsChange({ ...options, [key]: e.target.checked });

  const optionRow = (key, label, ready, hint) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, padding: 0, fontWeight: 400, width: 'auto', cursor: ready ? 'pointer' : 'not-allowed', color: ready ? '#1f2937' : '#9ca3af' }}>
      <input type="checkbox" checked={ready && !!options[key]} disabled={!ready} onChange={toggle(key)} style={{ width: 16, height: 16, margin: 0, flex: '0 0 auto', accentColor: 'var(--doc-accent, #7c3aed)' }} />
      <span>{label}</span>
      {!ready && <span style={{ fontSize: 12 }}>({hint})</span>}
    </label>
  );

  return (
    <div>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
        <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={18} /> Back</button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={onGeneratePdf} disabled={busy}>{busy ? 'Working…' : 'Generate PDF'}</button>
          <button className="btn btn-primary" onClick={onSendEmail} disabled={busy}>Send Email</button>
          <button className="btn btn-success" onClick={onPrint}><Printer size={18} /> Print Document</button>
        </div>
      </div>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24, padding: '10px 14px', marginBottom: 16, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Include on document:</span>
        {optionRow('signature', 'Buyer signature', sigReady, 'import in Company Settings')}
        {optionRow('seal', 'Company seal', sealReady, 'import in Company Settings')}
      </div>
      <PurchaseOrderDocument po={po} company={company} vendor={vendor} formatDateTH={formatDateTH} options={options} />
    </div>
  );
}

export function PurchaseOrderPrint({ po, company, vendor, formatDateTH, onBack, onPrint, onGeneratePdf, onSendEmail, busy, options = {}, onOptionsChange }) {
  return PurchaseOrderPrintV1({ po, company, vendor, formatDateTH, onBack, onPrint, onGeneratePdf, onSendEmail, busy, options, onOptionsChange });
}

export function PurchaseOrderDocument({ po, company, vendor, formatDateTH, options = {} }) {
  const accent = getDocThemeColor(company, 'purchase_order');
  const vatOn = po.useVat !== false;
  const inclusive = vatOn && po.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(po.subtotal || 0);
  const vat = Number(po.vat || 0);
  const total = Number(po.total || 0);

  const rows = inclusive
    ? [['ยอดรวม (ก่อน VAT)', money(total - vat)], [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)], ['ยอดสุทธิ (รวม VAT)', money(total), true]]
    : [['รวมเป็นเงิน', money(subtotal)], ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []), ['จำนวนเงินรวมทั้งสิ้น', money(total), true]];

  const meta = [['เลขที่', po.no], ['วันที่', po.date ? formatDateTH(po.date) : ''], ['วันที่คาดว่าจะได้รับ', po.expectedDate ? formatDateTH(po.expectedDate) : '—'], ['อ้างอิง', po.reference]];

  const sigExtra = (options.signature && company.signatureImage) || (options.seal && company.sealImage) ? (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 12, minHeight: 70, marginBottom: 4 }}>
      {options.seal && company.sealImage && <img src={company.sealImage} alt="Company seal" style={{ maxHeight: 80, maxWidth: 110 }} />}
      {options.signature && company.signatureImage && <img src={company.signatureImage} alt="Signature" style={{ maxHeight: 60, maxWidth: 160 }} />}
    </div>
  ) : null;

  return (
    <div className="print-doc" style={{ '--doc-accent': accent }}>
      <div className="document-copy">
        <div className="doc-header" style={{ borderBottomColor: accent }}>
          <div className="doc-header-left">
            {company.logoImage && <img src={company.logoImage} alt="Company Logo" className="doc-company-logo" />}
            <div className="doc-company">{company.name_th}</div>
            <div className="doc-address" style={{ whiteSpace: 'pre-line' }}>{company.address_th}</div>
            <div className="doc-tax">เลขประจำตัวผู้เสียภาษี {company.taxId || '-'}</div>
            {company.phone && <div className="doc-tax">โทร. {company.phone}</div>}
            <div className="section-divider"></div>
            <div className="doc-customer-label" style={{ color: accent }}>ผู้ขาย (Supplier)</div>
            <div className="doc-customer-name">{po.vendorName || vendor?.name || '-'}</div>
            <div className="doc-customer-addr" style={{ whiteSpace: 'pre-line' }}>{vendor?.address || '-'}</div>
            <div className="doc-customer-tax">เลขประจำตัวผู้เสียภาษี {vendor?.taxId || '-'}</div>
          </div>
          <div className="doc-header-right">
            <div className="doc-title" style={{ color: accent }}>ใบสั่งซื้อ</div>
            <div className="doc-title-en">Purchase Order</div>
            <div className="section-divider"></div>
            {meta.map(([label, value]) => (
              <div className="doc-meta-row" key={label}>
                <span className="doc-meta-label" style={{ color: accent }}>{label}</span>
                <span className="doc-meta-value">{value || '—'}</span>
              </div>
            ))}
          </div>
        </div>
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '10%' }}>จำนวน</th>
              <th style={{ width: '10%' }}>หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>ราคา/หน่วย</th>
              <th className="text-end" style={{ width: '14%' }}>จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {(po.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                <td>{it.unit || ''}</td>
                <td className="text-end">{money(it.unitCost)}</td>
                <td className="text-end">{money(Number(it.qty || 0) * Number(it.unitCost || 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(total)})</div>
            {po.note && <div className="mt-2 text-muted" style={{ whiteSpace: 'pre-line' }}>หมายเหตุ: {po.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter leftName={`ในนาม ${company.name_th}`} leftRole="ผู้สั่งซื้อ" leftExtra={sigExtra} rightName={`ในนาม ${po.vendorName || vendor?.name || ''}`} rightRole="ผู้ขาย" />
      </div>
    </div>
  );
}

export function SalesOrderPrintV1({ so, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = company.accentColor || '#7c3aed';
  const vatOn = so.useVat !== false;
  const vatRate = company.vatRate || '7.00';
  const discount = Number(so.discount || 0);

  const rows = [['รวมเป็นเงิน', `${money(so.subtotal)} บาท`], ...(discount ? [['ส่วนลด', `${money(discount)} บาท`]] : []), ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, `${money(so.vat)} บาท`]] : []), ['จำนวนเงินรวมทั้งสิ้น', `${money(so.total)} บาท`, true]];

  const meta = [['เลขที่', so.no], ['วันที่', so.sodate ? formatDateTH(so.sodate) : ''], ['ครบกำหนด', so.expectedDate ? formatDateTH(so.expectedDate) : '—'], ['ผู้ขาย', so.salespersonName], ['อ้างอิง', so.referenceDoc], ['ชื่องาน', so.projectName]];

  return (
    <div className="print-doc doc-compact" style={{ '--doc-accent': accent }}>
      <PrintToolbar onBack={onBack} onPrint={onPrint} showLayoutSelector={false} />
      <div className="document-copy">
        <DocHeader company={company} customer={{ name: so.customerName, address: so.customerAddress, taxId: so.customerTaxId }} title="ใบสั่งขาย" titleEn="Sales Order" meta={meta} accent={accent} />
        <table className="doc-table">
          <thead>
            <tr>
              <th style={{ width: '5%' }}>#</th>
              <th>รายละเอียด</th>
              <th className="text-end" style={{ width: '12%' }}>จำนวน</th>
              <th className="text-end" style={{ width: '15%' }}>ราคาต่อหน่วย</th>
              <th className="text-end" style={{ width: '15%' }}>มูลค่า</th>
            </tr>
          </thead>
          <tbody>
            {(so.items || []).map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td style={{ whiteSpace: 'pre-line' }}>{it.description || it.productName}</td>
                <td className="text-end">{Number(it.qty || 0).toLocaleString('en-US')}{it.unit ? ` ${it.unit}` : ''}</td>
                <td className="text-end">{money(it.unitPrice)}</td>
                <td className="text-end">{money(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="doc-bottom">
          <div className="doc-bottom-left">
            <div className="amount-words">({bahttext(so.total)})</div>
            {so.paymentTerms && <div className="mt-2" style={{ whiteSpace: 'pre-line' }}><span className="fw-semibold" style={{ color: accent }}>หมายเหตุ</span><br />{so.paymentTerms}</div>}
            {so.note && <div className="mt-2 text-muted" style={{ whiteSpace: 'pre-line' }}>{so.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>
        <SignatureFooter leftName={`ในนาม ${so.customerName || ''}`} leftRole="ผู้สั่งซื้อ" rightName={`ในนาม ${company.name_th}`} rightRole="ผู้ขาย" />
      </div>
    </div>
  );
}

export default PrintPreviewModal;