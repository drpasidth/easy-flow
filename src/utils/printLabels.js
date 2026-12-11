import { barcodeEan13, barcodeFactory, ean13Svg } from './ean13';
import { code128Svg } from './code128';
import { getQrBaseUrl, productQrDataUrl } from './productQr';

// Barcode value for a product, by kind:
// 'ean13'   -> 885 + factory no. + product no. (only for products in EAN-13 mode)
// 'factory' -> 885 + product code padded to 9 digits
// 'code128' -> the item code itself (letters and digits)
export function productBarcode(p, kind) {
  if (kind === 'code128') return String(p.code || '') || null;
  return kind === 'ean13' ? barcodeEan13(p.factoryNo, p.productNo) : barcodeFactory(p.code);
}

// Text printed under each label, in front of the item number.
// Factory barcode -> "FC # <code>", EAN-13 barcode -> "EAN13 # <code>", QR and Code 128 -> just the code.
export const LABEL_PREFIX = {
  qr: '',
  ean13: 'EAN13 # ',
  factory: 'FC # ',
  code128: '',
};

// Label size limits (mm). height 0 = automatic (fits the content).
export const LABEL_SIZE_LIMITS = { widthMin: 20, widthMax: 300, heightMin: 10, heightMax: 300 };
export const DEFAULT_LABEL_SIZE = { width: 80, height: 0 };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Opens a print window with one label per product.
// type: 'qr' (QR code of the item code), 'ean13' (EAN-13 barcode) or 'factory' (Factory barcode).
// size: { width, height } in mm. The barcode / QR scales to the width; height 0 = automatic.
// Products whose barcode cannot be built are skipped and listed.
// Returns { printed, skipped } or { error }.
// options.barScale: barcode / QR size in percent of the default (30–200, default 100).
// Each product may carry categoryName and subName; they are printed under the barcode with the name.
export const BAR_SCALE_LIMITS = { min: 30, max: 200, step: 10 };
export async function printItemLabels(products, type, size = DEFAULT_LABEL_SIZE, options = {}) {
  const width = Number(size?.width) || DEFAULT_LABEL_SIZE.width;
  const height = Number(size?.height) || 0;
  const scale = Math.min(BAR_SCALE_LIMITS.max, Math.max(BAR_SCALE_LIMITS.min, Number(options?.barScale) || 100)) / 100;
  if (width < LABEL_SIZE_LIMITS.widthMin || width > LABEL_SIZE_LIMITS.widthMax) {
    return { error: `ความกว้างป้ายต้องอยู่ระหว่าง ${LABEL_SIZE_LIMITS.widthMin}–${LABEL_SIZE_LIMITS.widthMax} mm` };
  }
  if (height !== 0 && (height < LABEL_SIZE_LIMITS.heightMin || height > LABEL_SIZE_LIMITS.heightMax)) {
    return { error: `ความสูงป้ายต้องเป็น 0 (อัตโนมัติ) หรืออยู่ระหว่าง ${LABEL_SIZE_LIMITS.heightMin}–${LABEL_SIZE_LIMITS.heightMax} mm` };
  }

  const win = window.open('', '_blank');
  if (!win) return { error: 'เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต pop-up' };

  const prefix = LABEL_PREFIX[type] ?? '';
  const labels = [];
  const skipped = [];
  const baseUrl = type === 'qr' ? await getQrBaseUrl() : '';
  for (const p of products) {
    const code = String(p.code || '');
    // Text under the barcode: item code, name, category and sub-category.
    const text = `<div class="item">${esc(prefix)}${esc(code)}</div>`
      + `<div class="pname">${esc(p.name || '')}</div>`
      + `<div class="pcat">Category: ${esc(p.categoryName || '-')}</div>`
      + `<div class="pcat">Sub-category: ${esc(p.subName || '-')}</div>`;
    if (type === 'qr') {
      // Same QR as the product page: the link to the product.
      const url = await productQrDataUrl(code, baseUrl);
      labels.push(`<div class="label"><img class="code" src="${url}" alt="">${text}</div>`);
    } else {
      const bc = productBarcode(p, type);
      const svg = bc && (type === 'code128' ? code128Svg(bc, { moduleWidth: 2, barHeight: 90 }) : ean13Svg(bc, { moduleWidth: 2, barHeight: 90 }));
      if (!svg) {
        skipped.push(code);
        continue;
      }
      labels.push(`<div class="label"><div class="code">${svg}</div>${text}</div>`);
    }
  }

  if (labels.length === 0) {
    win.close();
    return { error: `ไม่มีสินค้าที่สร้างบาร์โค้ดได้ (${skipped.join(', ')})` };
  }

  const pageSize = `${width}mm ${height ? `${height}mm` : 'auto'}`;
  win.document.open();
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Item labels</title><style>
    @page { size: ${pageSize}; margin: 0; }
    html, body { margin: 0; padding: 0; width: ${width}mm; font-family: monospace; color: #000; background: #fff; }
    .label { width: ${width}mm; ${height ? `height: ${height}mm;` : ''} box-sizing: border-box; padding: 3mm 2mm; text-align: center;
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      break-inside: avoid; page-break-after: always; overflow: hidden; }
    .label:last-child { page-break-after: auto; }
    /* Barcode area: fixed height labels give the barcode only the space left above the text. */
    .label .code { width: ${Math.round(width * 0.9 * scale)}mm; max-width: 100%; flex: none; ${height ? 'flex: 1 1 0; min-height: 0; display: flex; align-items: center; justify-content: center;' : ''} }
    .label img.code { width: ${Math.round(width * 0.7 * scale)}mm; max-width: 100%; height: auto; display: block; margin: 0 auto; ${height ? 'flex: 1 1 0; min-height: 0; width: auto; height: 100%; object-fit: contain;' : ''} }
    .label svg { width: 100%; height: ${height ? '100%' : 'auto'}; display: block; margin: 0 auto; }
    .label .item, .label .pname, .label .pcat { flex: none; }
    .item { font-size: ${width < 40 ? '8pt' : width < 60 ? '11pt' : '14pt'}; font-weight: bold; margin-top: 2mm; letter-spacing: 1px; word-break: break-all; }
    .pname { font-size: ${width < 40 ? '6pt' : width < 60 ? '8pt' : '10pt'}; margin-top: 1mm; word-break: break-word; }
    .pcat { font-size: ${width < 40 ? '5.5pt' : width < 60 ? '7pt' : '8.5pt'}; color: #333; }
    @media print { html, body { width: ${width}mm; } }
  </style></head><body>${labels.join('')}
  <script>
    // Wait until every QR/barcode image is ready, then open the print dialog once.
    (function () {
      var imgs = Array.prototype.slice.call(document.images);
      var pending = imgs.filter(function (i) { return !i.complete; });
      var printed = false;
      function go() { if (!printed) { printed = true; window.print(); } }
      if (pending.length === 0) { setTimeout(go, 200); return; }
      var left = pending.length;
      pending.forEach(function (i) {
        function done() { if (--left === 0) setTimeout(go, 200); }
        i.addEventListener('load', done);
        i.addEventListener('error', done);
      });
    })();
  </script>
  </body></html>`);
  win.document.close();

  return { printed: labels.length, skipped };
}
