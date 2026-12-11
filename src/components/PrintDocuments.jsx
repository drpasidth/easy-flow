import React from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import DocCopies from './DocCopies';
import { getDocThemeColor } from '../utils/docTheme';
// (getDocThemeColor is also used by PurchaseOrderPrint below)

// Print layouts for Quotation and Sales Order, following the biz-flow document templates
// (templates/accounting/quotation_print.html and sales_order_print.html):
// company + customer on the left, title + document details on the right, item table,
// amount in words with totals, then the signature row.

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function PrintToolbar({ onBack, onPrint }) {
  return (
    <div className="print-toolbar no-print">
      <button className="btn btn-outline" onClick={onBack}>
        <ArrowLeft size={18} /> Back
      </button>
      <button className="btn btn-success" onClick={onPrint}>
        <Printer size={18} /> Print Document
      </button>
    </div>
  );
}

export function DocHeader({ company, customer, title, titleEn, meta, accent, showCopyStamps }) {
  return (
    <div className="doc-header" style={{ borderBottomColor: accent }}>
      <div className="doc-header-left">
        <div className="doc-company">{company.name_th}</div>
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

export function QuotationPrint({ qt, company, formatDateTH, formatCurrency, onBack, onPrint }) {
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
        <PrintToolbar onBack={onBack} onPrint={onPrint} />
      </div>
      <DocCopies accent={accent}>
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

// Purchase Order print page: toolbar (signature/seal checkboxes, Generate PDF, Send Email, Print) and the document.
export function PurchaseOrderPrint({
  po, company, vendor, formatDateTH, onBack, onPrint, onGeneratePdf, onSendEmail, busy, options = {}, onOptionsChange,
}) {
  const sigReady = !!company.signatureImage;
  const sealReady = !!company.sealImage;
  const toggle = (key) => (e) => onOptionsChange && onOptionsChange({ ...options, [key]: e.target.checked });

  const optionRow = (key, label, ready, hint) => (
    <label
      style={{
        display: 'flex', alignItems: 'center', gap: 8, margin: 0, padding: 0,
        fontWeight: 400, width: 'auto', cursor: ready ? 'pointer' : 'not-allowed',
        color: ready ? '#1f2937' : '#9ca3af',
      }}
    >
      <input
        type="checkbox"
        checked={ready && !!options[key]}
        disabled={!ready}
        onChange={toggle(key)}
        style={{ width: 16, height: 16, margin: 0, flex: '0 0 auto', accentColor: 'var(--doc-accent, #7c3aed)' }}
      />
      <span>{label}</span>
      {!ready && <span style={{ fontSize: 12 }}>({hint})</span>}
    </label>
  );

  return (
    <div>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
        <button className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={18} /> Back
        </button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={onGeneratePdf} disabled={busy}>
            {busy ? 'Working…' : 'Generate PDF'}
          </button>
          <button className="btn btn-primary" onClick={onSendEmail} disabled={busy}>Send Email</button>
          <button className="btn btn-success" onClick={onPrint}>
            <Printer size={18} /> Print Document
          </button>
        </div>
      </div>
      <div
        className="no-print"
        style={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24,
          padding: '10px 14px', marginBottom: 16, background: '#fff',
          border: '1px solid #e5e7eb', borderRadius: 6,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Include on document:</span>
        {optionRow('signature', 'Buyer signature', sigReady, 'import in Company Settings')}
        {optionRow('seal', 'Company seal', sealReady, 'import in Company Settings')}
      </div>
      <PurchaseOrderDocument po={po} company={company} vendor={vendor} formatDateTH={formatDateTH} options={options} />
    </div>
  );
}

// Purchase Order document: company (buyer) on the left, supplier block below, items, totals, signatures.
export function PurchaseOrderDocument({ po, company, vendor, formatDateTH, options = {} }) {
  const accent = getDocThemeColor(company, 'purchase_order');
  const vatOn = po.useVat !== false;
  const inclusive = vatOn && po.vatType === 'inclusive';
  const vatRate = company.vatRate || '7.00';
  const subtotal = Number(po.subtotal || 0);
  const vat = Number(po.vat || 0);
  const total = Number(po.total || 0);

  const rows = inclusive
    ? [
      ['ยอดรวม (ก่อน VAT)', money(total - vat)],
      [`VAT ${vatRate}% (รวมอยู่ในราคา)`, money(vat)],
      ['ยอดสุทธิ (รวม VAT)', money(total), true],
    ]
    : [
      ['รวมเป็นเงิน', money(subtotal)],
      ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, money(vat)]] : []),
      ['จำนวนเงินรวมทั้งสิ้น', money(total), true],
    ];

  const meta = [
    ['เลขที่', po.no],
    ['วันที่', po.date ? formatDateTH(po.date) : ''],
    ['วันที่คาดว่าจะได้รับ', po.expectedDate ? formatDateTH(po.expectedDate) : '—'],
    ['อ้างอิง', po.reference],
  ];

  // Signature and seal images, shown only when their checkbox is ticked.
  const sigExtra = (options.signature && company.signatureImage) || (options.seal && company.sealImage) ? (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 12, minHeight: 70, marginBottom: 4 }}>
      {options.seal && company.sealImage && (
        <img src={company.sealImage} alt="Company seal" style={{ maxHeight: 80, maxWidth: 110 }} />
      )}
      {options.signature && company.signatureImage && (
        <img src={company.signatureImage} alt="Signature" style={{ maxHeight: 60, maxWidth: 160 }} />
      )}
    </div>
  ) : null;

  return (
    <div className="print-doc" style={{ '--doc-accent': accent }}>
      <div className="document-copy">
        <div className="doc-header" style={{ borderBottomColor: accent }}>
          <div className="doc-header-left">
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

        <SignatureFooter
          leftName={`ในนาม ${company.name_th}`}
          leftRole="ผู้สั่งซื้อ"
          leftExtra={sigExtra}
          rightName={`ในนาม ${po.vendorName || vendor?.name || ''}`}
          rightRole="ผู้ขาย"
        />
      </div>
    </div>
  );
}

export function SalesOrderPrint({ so, company, formatDateTH, formatCurrency, onBack, onPrint }) {
  const accent = company.accentColor || '#7c3aed';
  const vatOn = so.useVat !== false;
  const vatRate = company.vatRate || '7.00';
  const discount = Number(so.discount || 0);

  const rows = [
    ['รวมเป็นเงิน', `${money(so.subtotal)} บาท`],
    ...(discount ? [['ส่วนลด', `${money(discount)} บาท`]] : []),
    ...(vatOn ? [[`ภาษีมูลค่าเพิ่ม ${vatRate}%`, `${money(so.vat)} บาท`]] : []),
    ['จำนวนเงินรวมทั้งสิ้น', `${money(so.total)} บาท`, true],
  ];

  const meta = [
    ['เลขที่', so.no],
    ['วันที่', so.sodate ? formatDateTH(so.sodate) : ''],
    ['ครบกำหนด', so.expectedDate ? formatDateTH(so.expectedDate) : '—'],
    ['ผู้ขาย', so.salespersonName],
    ['อ้างอิง', so.referenceDoc],
    ['ชื่องาน', so.projectName],
  ];

  return (
    <div className="print-doc" style={{ '--doc-accent': accent }}>
      <PrintToolbar onBack={onBack} onPrint={onPrint} />
      <div className="document-copy">
        <DocHeader
          company={company}
          customer={{ name: so.customerName, address: so.customerAddress, taxId: so.customerTaxId }}
          title="ใบสั่งขาย"
          titleEn="Sales Order"
          meta={meta}
          accent={accent}
        />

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
            {so.paymentTerms && (
              <div className="mt-2" style={{ whiteSpace: 'pre-line' }}>
                <span className="fw-semibold" style={{ color: accent }}>หมายเหตุ</span><br />{so.paymentTerms}
              </div>
            )}
            {so.note && <div className="mt-2 text-muted" style={{ whiteSpace: 'pre-line' }}>{so.note}</div>}
          </div>
          <Totals rows={rows} accent={accent} />
        </div>

        <SignatureFooter
          leftName={`ในนาม ${so.customerName || ''}`}
          leftRole="ผู้สั่งซื้อ"
          rightName={`ในนาม ${company.name_th}`}
          rightRole="ผู้ขาย"
        />
      </div>
    </div>
  );
}
