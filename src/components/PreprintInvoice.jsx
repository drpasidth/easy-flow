import React, { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { bahttext } from '../utils/bahttext';
import { resolvePreprintLayout } from '../utils/preprintInvoiceLayout';
import './PreprintInvoice.css';

const CALIB_KEY = 'easyflow.preprintInvoice.calibration';
const DEFAULT_CALIB = { dx: 0, dy: 0, printHeader: true, fontSize: 16 };
const FONT_MIN = 10;
const FONT_MAX = 24;

function loadCalibration() {
  try {
    const saved = { ...DEFAULT_CALIB, ...JSON.parse(localStorage.getItem(CALIB_KEY) || '{}') };
    const fs = Number(saved.fontSize);
    saved.fontSize = Number.isFinite(fs) ? Math.min(FONT_MAX, Math.max(FONT_MIN, fs)) : DEFAULT_CALIB.fontSize;
    return saved;
  } catch {
    return DEFAULT_CALIB;
  }
}

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyText = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });

// Body lines in the order of the form columns. A whole-bill discount becomes its own line,
// because invoice items carry no per-line discount.
export function buildPreprintRows(inv) {
  const rows = (inv.items || []).map((it) => {
    const qty = Number(it.qty || 0);
    const price = Number(it.unitPrice || 0);
    return {
      code: it.productCode || '',
      desc: it.description || it.productName || '',
      qty: it.qty ? `${qtyText(qty)}${it.unit ? ` ${it.unit}` : ''}` : '',
      price: price ? money(price) : '',
      discount: '',
      amount: money(it.amount ?? qty * price),
    };
  });
  const discount = Number(inv.discountAmount || 0);
  if (discount > 0) {
    rows.push({ code: '', desc: 'ส่วนลดท้ายบิล', qty: '', price: '', discount: money(discount), amount: '' });
  }
  return rows;
}

// Same arithmetic as the other invoice prints: the grand total includes VAT.
export function buildPreprintTotals(inv, vatRate) {
  const vatOn = inv.useVat !== false;
  const total = Number(inv.total || 0);
  const vat = vatOn ? Number(inv.vat || 0) : 0;
  return {
    beforeVat: total - vat,
    vat,
    total,
    vatRate: vatOn ? `${vatRate}%` : '',
  };
}

export default function InvoicePreprintPrint({ inv, company, formatDateTH, onBack }) {
  const [calib, setCalib] = useState(loadCalibration);

  if (!inv) return null;

  // Coordinates: built-in defaults plus the overrides saved in Company Settings.
  const L = resolvePreprintLayout(company.preprintLayout);

  const updateCalib = (patch) => {
    const next = { ...calib, ...patch };
    setCalib(next);
    try { localStorage.setItem(CALIB_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const dx = Number(calib.dx) || 0;
  const dy = Number(calib.dy) || 0;
  const fontSize = Number(calib.fontSize) || DEFAULT_CALIB.fontSize;
  const rows = buildPreprintRows(inv);
  const totals = buildPreprintTotals(inv, company.vatRate || '7.00');
  const overflow = rows.length > L.items.rows;

  // Absolute box whose left edge is x (mm); text is clipped to width w.
  const box = (x, y, w, align = 'left', extra = {}) => ({
    left: `${x + dx}mm`,
    top: `${y + dy}mm`,
    width: `${w}mm`,
    textAlign: align,
    ...extra,
  });
  // Box whose right edge sits at rightX (for right-aligned numbers).
  const boxRight = (rightX, y, w) => box(rightX - w, y, w, 'right');

  const headerLines = [
    ...(company.address_th ? [company.address_th] : []),
    [company.phone && `Tel. ${company.phone}`, company.taxId && `เลขประจำตัวผู้เสียภาษี ${company.taxId}`]
      .filter(Boolean).join('    '),
  ].filter(Boolean);

  const meta = [
    [L.meta.dateTop, inv.invdate ? formatDateTH(inv.invdate) : ''],
    [L.meta.invoiceNoTop, inv.no || ''],
    [L.meta.termsTop, inv.paymentTerms || ''],
    [L.meta.dueDateTop, inv.dueDate ? formatDateTH(inv.dueDate) : ''],
  ];

  const it = L.items;

  return (
    <div className="preprint-wrap">
      <div className="preprint-toolbar no-print">
        <button className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={18} /> Back
        </button>
        <label className="preprint-calib">
          ปรับตำแหน่ง (มม.) X
          <input type="number" step="0.5" value={calib.dx} onChange={(e) => updateCalib({ dx: e.target.value })} />
          Y
          <input type="number" step="0.5" value={calib.dy} onChange={(e) => updateCalib({ dy: e.target.value })} />
        </label>
        <label className="preprint-calib">
          <input type="checkbox" checked={calib.printHeader} onChange={(e) => updateCalib({ printHeader: e.target.checked })} />
          พิมพ์ชื่อ/ที่อยู่บริษัทด้วย (ปิดไว้ถ้าฟอร์มพิมพ์ไว้แล้ว)
        </label>
        <label className="preprint-calib preprint-fontsize">
          ขนาดตัวอักษร (TH SarabunPSK)
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '2px 10px' }}
            disabled={fontSize <= FONT_MIN}
            onClick={() => updateCalib({ fontSize: Math.max(FONT_MIN, fontSize - 1) })}
            aria-label="Decrease font size"
          >
            A−
          </button>
          <b style={{ minWidth: 44, textAlign: 'center' }}>{fontSize} pt</b>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '2px 10px' }}
            disabled={fontSize >= FONT_MAX}
            onClick={() => updateCalib({ fontSize: Math.min(FONT_MAX, fontSize + 1) })}
            aria-label="Increase font size"
          >
            A+
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '2px 10px' }}
            disabled={fontSize === DEFAULT_CALIB.fontSize}
            onClick={() => updateCalib({ fontSize: DEFAULT_CALIB.fontSize })}
          >
            Reset 16
          </button>
        </label>
        <button className="btn btn-success" onClick={() => window.print()}>
          <Printer size={18} /> Print
        </button>
        <div className="preprint-note">
          พิมพ์ครั้งเดียว ฟอร์มชุด 4 ใบจะได้สำเนาครบทุกชุดจากแรงกดปากกา/กระดาษคาร์บอน
          {overflow && <span className="preprint-warn"> • รายการเกิน {it.rows} บรรทัด: ฟอร์มนี้ไม่พอ ต้องใช้ใบต่อ</span>}
        </div>
      </div>

      <div className="preprint-sheet" style={{ fontSize: `${fontSize}pt` }}>
        {calib.printHeader && (
          <>
            <div className="pp-text pp-company-name" style={box(L.header.centerX - L.header.width / 2, L.header.nameTop, L.header.width, 'center', { fontSize: `${fontSize + 2}pt` })}>
              {company.name_th}
            </div>
            <div className="pp-text pp-company-addr" style={box(L.header.centerX - L.header.width / 2, L.header.addressTop, L.header.width, 'center')}>
              {headerLines.join('\n')}
            </div>
          </>
        )}

        {/* Customer block (left) */}
        <div className="pp-text" style={box(L.customer.codeX, L.customer.codeTop, 40)}>
          {inv.customerCode || inv.customerId || ''}
        </div>
        <div className="pp-text" style={box(L.customer.nameX, L.customer.nameTop, L.customer.nameWidth)}>
          {inv.customerName || ''}
        </div>
        <div className="pp-text pp-pre" style={box(L.customer.addressX, L.customer.addressTop, L.customer.addressWidth, 'left', { height: `${L.customer.addressHeight}mm` })}>
          {[inv.customerAddress, inv.customerTaxId && `เลขประจำตัวผู้เสียภาษี ${inv.customerTaxId}`].filter(Boolean).join('\n')}
        </div>

        {/* Document block (right) */}
        {meta.map(([top, value], i) => (
          <div key={i} className="pp-text" style={box(L.meta.x, top, L.meta.width)}>{value}</div>
        ))}

        {/* Item body */}
        {Array.from({ length: it.rows }).map((_, i) => {
          const r = rows[i];
          if (!r) return null;
          const top = it.firstTop + i * it.pitch;
          return (
            <React.Fragment key={i}>
              <div className="pp-text" style={box(it.code.x, top, it.code.width)}>{r.code}</div>
              <div className="pp-text" style={box(it.desc.x, top, it.desc.width)}>{r.desc}</div>
              <div className="pp-text" style={boxRight(it.qty.rightX, top, it.qty.width)}>{r.qty}</div>
              <div className="pp-text" style={boxRight(it.price.rightX, top, it.price.width)}>{r.price}</div>
              <div className="pp-text" style={boxRight(it.discount.rightX, top, it.discount.width)}>{r.discount}</div>
              <div className="pp-text" style={boxRight(it.amount.rightX, top, it.amount.width)}>{r.amount}</div>
            </React.Fragment>
          );
        })}

        {/* Bottom: amount text and totals */}
        <div className="pp-text" style={box(L.amountText.x, L.amountText.top, L.amountText.width)}>
          ({bahttext(totals.total)})
        </div>
        <div className="pp-text" style={boxRight(L.totals.rightX, L.totals.subtotalTop, L.totals.width)}>{money(totals.beforeVat)}</div>
        <div className="pp-text" style={box(L.totals.vatRateX, L.totals.vatTop, L.totals.vatRateWidth)}>{totals.vatRate}</div>
        <div className="pp-text" style={boxRight(L.totals.rightX, L.totals.vatTop, L.totals.width)}>{money(totals.vat)}</div>
        <div className="pp-text" style={boxRight(L.totals.rightX, L.totals.grandTop, L.totals.width)}>{money(totals.total)}</div>
      </div>
    </div>
  );
}
