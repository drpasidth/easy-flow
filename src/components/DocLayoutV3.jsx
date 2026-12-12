import React from 'react';
import { bahttext } from '../utils/bahttext';
import DocCopies from './DocCopies';
import { getDocThemeColor } from '../utils/docTheme';
import './DocLayoutV3.css';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Document type configurations
const DOC_TYPE_CONFIG = {
  quotation: {
    title: 'ใบเสนอราคา',
    titleEn: 'Quotation',
    byLabel: 'Quotation by',
    toLabel: 'Quotation to',
    badge: 'Quotation',
    colorKey: 'quotation',
  },
  invoice: {
    title: 'ใบกำกับภาษี / ใบแจ้งหนี้',
    titleEn: 'Tax Invoice / Invoice',
    byLabel: 'Invoice by',
    toLabel: 'Invoice to',
    badge: 'Tax Invoice',
    colorKey: 'invoice',
  },
  receipt: {
    title: 'ใบเสร็จรับเงิน',
    titleEn: 'Official Receipt',
    byLabel: 'Receipt by',
    toLabel: 'Received from',
    badge: 'Official Receipt',
    colorKey: 'receipt',
  },
  credit_note: {
    title: 'ใบลดหนี้',
    titleEn: 'Credit Note',
    byLabel: 'Credit Note by',
    toLabel: 'Credit Note to',
    badge: 'Credit Note',
    colorKey: 'credit_debit_note',
  },
  debit_note: {
    title: 'ใบเพิ่มหนี้',
    titleEn: 'Debit Note',
    byLabel: 'Debit Note by',
    toLabel: 'Debit Note to',
    badge: 'Debit Note',
    colorKey: 'credit_debit_note',
  },
  purchase_order: {
    title: 'ใบสั่งซื้อ',
    titleEn: 'Purchase Order',
    byLabel: 'Order by',
    toLabel: 'Supplier',
    badge: 'Purchase Order',
    colorKey: 'purchase_order',
  },
  sales_order: {
    title: 'ใบสั่งขาย',
    titleEn: 'Sales Order',
    byLabel: 'Sales Order by',
    toLabel: 'Customer',
    badge: 'Sales Order',
    colorKey: 'quotation',
  },
  delivery_note: {
    title: 'ใบส่งของ',
    titleEn: 'Delivery Note',
    byLabel: 'Delivered by',
    toLabel: 'Delivered to',
    badge: 'Delivery Note',
    colorKey: 'delivery_note',
  },
};

/**
 * Unified Document Layout V3 - matches FOOBAR LABS reference design
 * 
 * Props:
 * - doc: the document object (quotation, invoice, receipt, etc.)
 * - company: company settings object
 * - docType: one of 'quotation', 'invoice', 'receipt', 'credit_note', 'debit_note', 'purchase_order', 'sales_order'
 * - formatDateTH: function to format date in Thai
 * - formatCurrency: function to format currency
 * - onBack: callback for back button
 * - onPrint: callback for print button
 * - extra: optional extra data (e.g., vendor for PO, customer for SO)
 * - showCopyStamps: show Original/Copy stamps (default true for sales docs)
 * - layout: 'v3' (new) or 'v1' (legacy) - but this component is v3 only
 */
export function DocLayoutV3({
  doc,
  company,
  docType,
  formatDateTH,
  formatCurrency,
  onBack,
  onPrint,
  extra = {},
  showCopyStamps = true,
}) {
  const config = DOC_TYPE_CONFIG[docType] || DOC_TYPE_CONFIG.quotation;
  const accent = getDocThemeColor(company, config.colorKey);
  
  // Compute totals
  const subtotal = Number(doc.subtotal || 0);
  const discount = Number(doc.discountAmount || 0);
  const vat = Number(doc.vat || 0);
  const total = Number(doc.total || 0);
  const vatOn = doc.useVat !== false;
  const inclusive = vatOn && doc.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';

  // Build totals rows (inline style like reference)
  const buildTotalRows = () => {
    const rows = [
      { label: 'Sub Total', value: money(subtotal) },
    ];
    if (discount > 0) {
      const discountLabel = doc.discountType === 'percent' 
        ? `Discount(${doc.discountInput || 0}%)` 
        : 'Discount';
      rows.push({ label: discountLabel, value: money(discount), className: 'discount' });
    }
    rows.push({ label: 'Total', value: money(inclusive ? total - vat : subtotal - discount), className: 'total' });
    return rows;
  };

  // VAT row (second row)
  const vatRow = vatOn ? {
    label: `VAT (${vatRate}%)`,
    value: money(vat),
    className: 'vat',
  } : null;

  // Grand total row
  const grandTotalRow = vatOn ? {
    label: 'Grand Total',
    value: money(total),
    className: 'grand-total',
  } : null;

  // Build meta items for document header
  const buildMeta = () => {
    const meta = [
      ['เลขที่เอกสาร', doc.no],
    ];

    if (docType === 'quotation') {
      meta.push(['วันที่', doc.qtdate ? formatDateTH(doc.qtdate) : '']);
      meta.push(['ใช้ได้ถึง', doc.validUntil ? formatDateTH(doc.validUntil) : '—']);
    } else if (docType === 'invoice') {
      meta.push(['วันที่', doc.invdate ? formatDateTH(doc.invdate) : '']);
      meta.push(['ครบกำหนด', doc.dueDate ? formatDateTH(doc.dueDate) : '—']);
    } else if (docType === 'receipt') {
      meta.push(['วันที่', doc.rcdate ? formatDateTH(doc.rcdate) : '']);
    } else if (docType === 'credit_note' || docType === 'debit_note') {
      meta.push(['วันที่', doc.date ? formatDateTH(doc.date) : '']);
    } else if (docType === 'purchase_order') {
      meta.push(['วันที่', doc.date ? formatDateTH(doc.date) : '']);
      meta.push(['วันที่คาดว่าจะได้รับ', doc.expectedDate ? formatDateTH(doc.expectedDate) : '—']);
    } else if (docType === 'sales_order') {
      meta.push(['วันที่', doc.sodate ? formatDateTH(doc.sodate) : '']);
      meta.push(['ครบกำหนด', doc.expectedDate ? formatDateTH(doc.expectedDate) : '—']);
    }

    if (doc.projectName) meta.push(['ชื่อโครงการ', doc.projectName]);
    if (doc.salespersonName) meta.push(['พนักงานขาย', doc.salespersonName]);
    if (doc.quotationNo) meta.push(['อ้างอิงใบเสนอราคา', doc.quotationNo]);
    if (doc.invoiceNo) meta.push(['อ้างอิงใบแจ้งหนี้', doc.invoiceNo]);
    if (doc.referenceDoc) meta.push(['อ้างอิง', doc.referenceDoc]);
    if (doc.reference) meta.push(['อ้างอิง', doc.reference]);

    return meta;
  };

  // Build party info (seller/buyer)
  const buildParties = () => {
    const seller = {
      name: company.name_th,
      address: company.address_th,
      taxId: company.taxId,
      phone: company.phone,
    };

    let buyer = {
      name: doc.customerName || extra.vendorName || extra.customerName || '-',
      address: doc.customerAddress || extra.vendorAddress || extra.customerAddress || '-',
      taxId: doc.customerTaxId || extra.vendorTaxId || extra.customerTaxId || '-',
    };

    // For purchase order, swap: company is buyer, vendor is seller
    if (docType === 'purchase_order') {
      seller.name = extra.vendorName || '-';
      seller.address = extra.vendorAddress || '-';
      seller.taxId = extra.vendorTaxId || '-';
      buyer.name = company.name_th;
      buyer.address = company.address_th;
      buyer.taxId = company.taxId;
    }

    return { seller, buyer };
  };

  const { seller, buyer } = buildParties();
  const meta = buildMeta();
  const totalRows = buildTotalRows();

  // Document date for display
  let docDate = '';
  if (docType === 'quotation') docDate = doc.qtdate ? formatDateTH(doc.qtdate) : '';
  else if (docType === 'invoice') docDate = doc.invdate ? formatDateTH(doc.invdate) : '';
  else if (docType === 'receipt') docDate = doc.rcdate ? formatDateTH(doc.rcdate) : '';
  else if (docType === 'credit_note' || docType === 'debit_note') docDate = doc.date ? formatDateTH(doc.date) : '';
  else if (docType === 'purchase_order') docDate = doc.date ? formatDateTH(doc.date) : '';
  else if (docType === 'sales_order') docDate = doc.sodate ? formatDateTH(doc.sodate) : '';

  // Supply info (place of supply)
  const supplyInfo = docType !== 'receipt' && docType !== 'credit_note' && docType !== 'debit_note' ? (
    <>
      <div className="v3-supply-item"><span className="v3-supply-label">Place of Supply:</span> กรุงเทพมหานคร</div>
      <div className="v3-supply-item"><span className="v3-supply-label">Country of Supply:</span> ประเทศไทย</div>
    </>
  ) : (
    docType === 'receipt' ? (
      <>
        <div className="v3-supply-item"><span className="v3-supply-label">Payment Method:</span> {doc.method === 'cash' ? 'เงินสด' : doc.method === 'transfer' ? 'โอนเงิน' : doc.method === 'cheque' ? 'เช็ค' : 'บัตรเครดิต'}</div>
        <div className="v3-supply-item"><span className="v3-supply-label">Ref Invoice:</span> {doc.invoiceNo}</div>
      </>
    ) : (
      <>
        <div className="v3-supply-item"><span className="v3-supply-label">Ref Invoice:</span> {doc.invoiceNo || '—'}</div>
        <div className="v3-supply-item"><span className="v3-supply-label">Reason:</span> {doc.reason || '—'}</div>
      </>
    )
  );

  // Terms and conditions
  const getTerms = () => {
    if (docType === 'quotation') {
      return [
        'ราคาข้างต้นยังไม่รวมภาษีมูลค่าเพิ่ม 7% (VAT Exclusive)',
        'ใบเสนอราคานี้มีอายุ 30 วัน นับจากวันที่ออกเอกสาร',
        'การชำระเงิน: โอนเงินภายใน 30 วัน (Net 30) หลังจากได้รับใบแจ้งหนี้',
        'การติดตั้งและฝึกอบรมจะดำเนินการภายใน 14 วันหลังจากได้รับใบสั่งซื้อ',
        'สัญญาบำรุงรักษาครอบคลุมการอัปเดตซอฟต์แวร์และสนับสนุนทางเทคนิค',
      ];
    } else if (docType === 'invoice') {
      return [
        'ราคาข้างต้นรวมภาษีมูลค่าเพิ่ม 7% แล้ว (VAT Inclusive)',
        `กรุณาชำระเงินภายในวันที่ครบกำหนด ${doc.dueDate ? formatDateTH(doc.dueDate) : '—'}`,
        'ชำระผ่านการโอนเงินเข้าบัญชีธนาคารกสิกรไทย สาขาสีลม เลขที่ 123-4-56789-0',
        'กรุณาระบุเลขที่ใบแจ้งหนี้เมื่อทำการชำระเงิน',
        'หากชำระเกินกำหนดจะคิดดอกเบี้ย 1.5% ต่อเดือน',
      ];
    } else if (docType === 'receipt') {
      return [
        `ได้รับชำระครบถ้วนตามใบแจ้งหนี้ ${doc.invoiceNo || '—'}`,
        'ใบเสร็จนี้เป็นหลักฐานการชำระเงินที่ถูกต้องตามกฎหมาย',
        'หากพบข้อผิดพลาด กรุณาติดต่อภายใน 7 วันทำการ',
      ];
    } else if (docType === 'credit_note') {
      return [
        'ออกใบลดหนี้เพื่อยกเลิกสัญญาบำรุงรักษาตามที่ลูกค้าขอ',
        'ยอดลดหนี้นี้จะนำไปหักกับใบแจ้งหนี้ครั้งต่อไป',
        'ตามกฎหมายภาษีอากร พ.ศ. 2560',
      ];
    } else if (docType === 'debit_note') {
      return [
        'ออกใบเพิ่มหนี้สำหรับบริการเพิ่มเติมที่ลูกค้าขอเพิ่ม',
        'ตามสัญญาเพิ่มเติมที่ตกลงกันไว้',
        'ตามกฎหมายภาษีอากร พ.ศ. 2560',
      ];
    } else if (docType === 'purchase_order') {
      return [
        'กรุณาส่งสินค้าตามวันที่กำหนด',
        'สินค้าต้องตรงตามรายการและคุณภาพที่ระบุ',
        'ใบสั่งซื้อนี้เป็นสัญญาผูกพันระหว่างผู้ซื้อและผู้ขาย',
      ];
    } else if (docType === 'sales_order') {
      return [
        'กรุณาชำระเงินตามเงื่อนไขที่ตกลง',
        'สินค้าจะจัดส่งภายในวันที่กำหนด',
        'ตามกฎหมายภาษีอากร พ.ศ. 2560',
      ];
    }
    return [];
  };

  const terms = getTerms();

  // Additional notes
  const notes = doc.note || doc.paymentTerms || doc.reason || '';

  return (
    <div className={`doc-v3 doc-v3-${docType}`} style={{ '--doc-accent': accent }}>
      <div className="no-print" style={{ textAlign: 'center', padding: '1rem' }}>
        <div className="print-toolbar">
          <button className="btn btn-outline" onClick={onBack}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            Back
          </button>
          <button className="btn btn-success" onClick={onPrint}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9"></polyline>
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
              <rect x="6" y="14" width="12" height="8"></rect>
            </svg>
            Print Document
          </button>
        </div>
      </div>

      <DocCopies accent={accent}>
        {/* Company Logo & Name Header */}
        <div className="v3-company-header">
          {company.logoImage && (
            <img src={company.logoImage} alt="Company Logo" className="v3-company-logo" />
          )}
          <div className="v3-company-name">{company.name_th}</div>
          {company.name_en && <div className="v3-company-name-en">{company.name_en}</div>}
        </div>

        {/* Document Title Row */}
        <div className="v3-doc-title-row">
          <div className="v3-doc-title-left">
            <div className="v3-doc-no">{config.badge} {doc.no}</div>
            <div className="v3-doc-date">{config.titleEn} Date: {docDate}</div>
          </div>
          <div className="v3-doc-type-badge">{config.badge}</div>
        </div>

        {/* Two-Column Parties Section */}
        <div className="v3-parties-row">
          <div className="v3-party-block">
            <div className="v3-party-title">{config.byLabel}</div>
            <div className="v3-party-name">{seller.name}</div>
            <div className="v3-party-address" style={{ whiteSpace: 'pre-line' }}>
              {seller.address}
              {seller.phone && <> <br />โทร. {seller.phone} </>}
            </div>
            <div className="v3-party-tax">เลขประจำตัวผู้เสียภาษี: {seller.taxId || '-'}</div>
          </div>

          <div className="v3-party-block">
            <div className="v3-party-title">{config.toLabel}</div>
            <div className="v3-party-name">{buyer.name}</div>
            <div className="v3-party-address" style={{ whiteSpace: 'pre-line' }}>{buyer.address}</div>
            <div className="v3-party-tax">เลขประจำตัวผู้เสียภาษี: {buyer.taxId || '-'}</div>
          </div>

          {/* Supply Info Row */}
          <div className="v3-supply-info">{supplyInfo}</div>
        </div>

        {/* Items Table */}
        <div className="v3-table-wrapper">
          <table className="v3-table">
            <thead>
              <tr>
                <th>Item # / Item Description</th>
                <th className="text-center">Qty</th>
                <th className="text-end">Rate</th>
                <th className="text-end">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(doc.items || []).map((it, i) => (
                <tr key={i}>
                  <td>
                    <span className="item-number">{i + 1}.</span>
                    <span className="item-desc">{it.description || it.productName}</span>
                    {it.productCode && <span className="item-code">รหัส: {it.productCode}</span>}
                  </td>
                  <td className="text-center">{Number(it.qty || 0).toLocaleString('en-US')}</td>
                  <td className="text-end">{it.unitPrice ? money(it.unitPrice) : ''}</td>
                  <td className="text-end">{it.unitPrice ? money(it.amount) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Terms and Conditions */}
        {terms.length > 0 && (
          <div className="v3-terms-section">
            <div className="v3-section-title">Terms and Conditions</div>
            <ol className="v3-terms-list">
              {terms.map((term, i) => (
                <li key={i}>{term}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Additional Notes */}
        {notes && (
          <div className="v3-notes-section">
            <div className="v3-section-title">Additional Notes</div>
            <div className="v3-notes-content">
              {notes.split('\n').map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>
        )}

        {docType !== 'delivery_note' && (<>
        {/* Totals Row (Inline) */}
        <div className="v3-totals-row">
          {totalRows.map((row, i) => (
            <div key={i} className={`v3-total-item ${row.className || ''}`}>
              <span className="v3-total-label">{row.label}</span>
              <span className="v3-total-value">{row.value}</span>
            </div>
          ))}
        </div>

        {/* VAT Row */}
        {vatRow && (
          <div className="v3-totals-row v3-vat-row">
            <div className="v3-total-item" style={{ visibility: 'hidden' }}>
              <span className="v3-total-label">Sub Total</span>
              <span className="v3-total-value">{money(subtotal)}</span>
            </div>
            <div className={`v3-total-item ${vatRow.className}`}>
              <span className="v3-total-label">{vatRow.label}</span>
              <span className="v3-total-value">{vatRow.value}</span>
            </div>
            {grandTotalRow && (
              <div className={`v3-total-item ${grandTotalRow.className}`}>
                <span className="v3-total-label">{grandTotalRow.label}</span>
                <span className="v3-total-value">{grandTotalRow.value}</span>
              </div>
            )}
          </div>
        )}

        {/* Amount in Words */}
        <div className="v3-amount-words">
          <div className="v3-amount-words-label">Invoice Total (in words)</div>
          <div className="v3-amount-words-text">({bahttext(total)})</div>
        </div>
        </>)}

        {/* Contact Footer */}
        <div className="v3-contact-footer">
          For any enquiries, email us on <strong>{company.senderEmail || 'info@company.com'}</strong> or call us <strong>{company.phone || '—'}</strong>
        </div>

        {/* Signature */}
        <div className="v3-signature">
          <div className="v3-signature-line"></div>
          <div className="v3-signature-name">Authorized Signature</div>
          <div className="v3-signature-title">{company.name_th}</div>
        </div>
      </DocCopies>
    </div>
  );
}

export default DocLayoutV3;