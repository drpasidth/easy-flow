// Reads Shopee shipping-label PDFs (one order per page) and returns orders in the same shape
// as server/shopee.js normalizeOrder(), so the Shopee import modal can use them directly.
// Labels carry no prices, so unitPrice is 0 and the user fills it in on the import screen.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

// Group text fragments into visual rows (top to bottom). Fragments on the same baseline
// are joined left to right; a space is added only where there is a real gap between them.
export async function pageRows(page) {
  const content = await page.getTextContent();
  const frags = content.items
    .filter((it) => it.str.trim() !== '')
    .map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 }))
    .sort((a, b) => (b.y - a.y) || (a.x - b.x));

  const groups = [];
  for (const f of frags) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last.y - f.y) <= 2) last.frags.push(f);
    else groups.push({ y: f.y, frags: [f] });
  }

  return groups.map((g) => {
    const fs = g.frags.sort((a, b) => a.x - b.x);
    let text = '';
    let prevEnd = null;
    for (const f of fs) {
      if (prevEnd !== null && f.x - prevEnd > 2) text += ' ';
      text += f.str;
      prevEnd = f.x + f.w;
    }
    return { y: g.y, text: text.replace(/\s+/g, ' ').trim() };
  });
}

// Shopee order numbers start with the order date as YYMMDD, e.g. 261224... = 2026-12-24.
function dateFromOrderNo(orderNo) {
  const m = orderNo.match(/^(\d{2})(\d{2})(\d{2})/);
  if (!m) return '';
  const [, yy, mm, dd] = m;
  if (Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || Number(dd) > 31) return '';
  return `20${yy}-${mm}-${dd}`;
}

// Address rows on the label contain a province/district/road keyword or a 5-digit postal code.
const ADDRESS_HINT = /บล|เภอ|หวัด|แขวง|ถนน|ซอย|หมู|เขต|\d{5}/;

function parseLabel(rows) {
  const orderIdx = rows.findIndex((r) => /Shopee Order No\.\s*[A-Z0-9]{8,}/.test(r.text));
  if (orderIdx < 0) return null;
  const orderNo = rows[orderIdx].text.match(/Shopee Order No\.\s*([A-Z0-9]{8,})/)[1];

  // Recipient name: the text after "(TO)" on the same row.
  const toIdx = rows.findIndex((r) => r.text.includes('(TO)'));
  let customerName = '';
  if (toIdx >= 0) customerName = rows[toIdx].text.split('(TO)')[1].trim();

  // Recipient address: address-looking rows between the "(TO)" row and the order-number row.
  let customerAddress = '';
  if (toIdx >= 0 && orderIdx > toIdx) {
    customerAddress = rows
      .slice(toIdx + 1, orderIdx)
      .filter((r) => ADDRESS_HINT.test(r.text))
      .map((r) => r.text)
      .join(' ')
      .replace(/\s+,/g, ',')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Items: rows between the item table header and the "จำนวนรวม" (total) row.
  const hdrIdx = rows.findIndex((r) => r.text.startsWith('#') && /ชื่อสินค/.test(r.text));
  const endIdx = rows.findIndex((r) => /จ.{0,2}นวนรวม/.test(r.text));
  const items = [];
  if (hdrIdx >= 0) {
    const stop = endIdx > hdrIdx ? endIdx : orderIdx;
    for (const r of rows.slice(hdrIdx + 1, stop)) {
      // "<no> <product, option, ...> <qty>" - the last number on the row is the quantity.
      const m = r.text.match(/^(\d+)\s+(.+?)\s+(\d+)$/);
      if (!m) continue;
      const qty = Number(m[3]);
      items.push({ productName: m[2].trim(), productCode: '', qty, unitPrice: 0, amount: 0 });
    }
  }

  return {
    shopeeOrderNo: orderNo,
    sodate: dateFromOrderNo(orderNo),
    customerName: customerName || 'Shopee customer',
    customerPhone: '',
    customerAddress,
    status: 'PDF',
    items,
    shopeeTotal: 0,
  };
}

// Returns { orders, skippedPages }. Pages without a Shopee order number are listed in skippedPages.
export async function parseShopeeLabelsPdf(buffer) {
  const doc = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;
  const orders = [];
  const seen = new Set();
  const skippedPages = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const order = parseLabel(await pageRows(page));
      if (!order) { skippedPages.push(p); continue; }
      if (seen.has(order.shopeeOrderNo)) continue;
      seen.add(order.shopeeOrderNo);
      orders.push(order);
    }
  } finally {
    await doc.destroy();
  }
  return { orders, skippedPages };
}
