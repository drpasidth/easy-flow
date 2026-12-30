// Reads "365" order-label PDFs. Unlike Shopee labels, one order can span several pages:
// the first page has the header (#orderNo, date, recipient, COD amount) and later pages only
// hold more items. A footer "รวม N" gives the total quantity, which is used to check the parse.
// Returns orders in the same shape as the Shopee parsers, with channel '365'.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageRows } from './shopeePdf.js';

const HEADER_RE = /^#\s*(\d{4,})$/;
const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const ITEM_RE = /^(\d+)\.\s*\*?\s*(.*)$/;
// Anything that looks like a Thai address line (postal code, province/district/sub-district markers).
const ADDRESS_HINT = /\d{5}|ต\.|อ\.|จ\.|ม\.|ถ\.|ซอย|หมู่|ถนน|ตำบล|อำเภอ|จังหวัด|แขวง|เขต/;

function isoFromDMY(s) {
  const m = s.match(DATE_RE);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

// "น้ำพริกนรกกุ้ง มินิ P9 (น้ำหนัก: 0.15 (กก.), แพค 3" -> name "น้ำพริกนรกกุ้ง มินิ", qty 3
function parseItemName(rest) {
  let qty = 0;
  let name = rest;
  const packQty = rest.match(/แพค\s*(\d+)\s*$/);
  if (packQty) {
    qty = Number(packQty[1]);
    name = rest.slice(0, packQty.index);
  } else {
    const tail = rest.match(/\s(\d+)\s*$/); // e.g. "น้ำพริก GIFTSET รวม 15 รสชาติ 10"
    if (tail) {
      qty = Number(tail[1]);
      name = rest.slice(0, tail.index);
    }
  }
  name = name.replace(/\s+P9\b.*$/, '').replace(/[\s,(]+$/, '').trim();
  return { productName: name, productCode: '', qty, unitPrice: 0, amount: 0 };
}

function finalize(order) {
  if (!order) return null;
  const qtySum = order.items.reduce((s, it) => s + it.qty, 0);
  const warnings = [];
  if (order.footerQty !== null && order.footerQty !== qtySum) {
    warnings.push(`จำนวนในใบ ${order.footerQty} แต่อ่านได้ ${qtySum}`);
  }
  const parts = [`365 #${order.orderNo}`];
  if (order.phone) parts.push(`โทร ${order.phone}`);
  if (order.paymentType === 'cod') parts.push(`COD ${order.codAmount.toFixed(2)} บาท`);
  else parts.push('ไม่ต้องเก็บเงิน');
  if (order.remark) parts.push(order.remark);
  if (warnings.length) parts.push(`⚠ ${warnings.join('; ')}`);
  return {
    channel: '365',
    shopeeOrderNo: order.orderNo,
    sodate: order.sodate,
    customerName: order.customerName || '365 customer',
    customerPhone: order.phone,
    customerAddress: order.address.join(' '),
    note: parts.join(' · '),
    status: 'PDF',
    items: order.items,
    shopeeTotal: order.codAmount,
    warnings,
  };
}

// Returns { orders, skippedPages }. Returns an empty orders list if the file is not in this format.
export async function parseOrders365Pdf(buffer) {
  const doc = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;
  const orders = [];
  const skippedPages = [];
  try {
    let current = null;
    for (let p = 1; p <= doc.numPages; p++) {
      const rows = await pageRows(await doc.getPage(p));
      const headerIdx = rows.findIndex((r) => HEADER_RE.test(r.text));
      const dateRow = rows.find((r) => DATE_RE.test(r.text));

      if (headerIdx >= 0) {
        const done = finalize(current);
        if (done) orders.push(done);
        current = {
          orderNo: rows[headerIdx].text.match(HEADER_RE)[1],
          sodate: dateRow ? isoFromDMY(dateRow.text) : '',
          customerName: '',
          phone: '',
          address: [],
          paymentType: 'cod',
          codAmount: 0,
          remark: '',
          footerQty: null,
          items: [],
        };
      } else if (!current) {
        skippedPages.push(p);
        continue;
      }

      let inRecipient = false; // inside the recipient block (after "ผู้รับ:" until phone/payment line)
      let lastItem = null;
      const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
      for (const r of rows.slice(startIdx)) {
        const t = r.text;

        const footer = t.match(/^รวม\s+(\d+)$/) || t.match(/^\*ข้อมูล.*รวม\s+(\d+)$/);
        if (footer) { current.footerQty = Number(footer[1]); lastItem = null; continue; }

        const item = t.match(ITEM_RE);
        if (item) {
          lastItem = parseItemName(item[2]);
          current.items.push(lastItem);
          inRecipient = false;
          continue;
        }

        const price = t.match(/ราคาต่อชิ้น:\s*([\d,]+(?:\.\d+)?)/);
        if (price && lastItem) { lastItem.unitPrice = Number(price[1].replace(/,/g, '')); lastItem.amount = lastItem.qty * lastItem.unitPrice; continue; }

        if (/^ผู้รับ:/.test(t)) {
          current.customerName = t.replace(/^ผู้รับ:\s*/, '').trim();
          inRecipient = true;
          continue;
        }

        if (/^โทร:/.test(t)) {
          const phone = t.match(/โทร:\s*([\d-]+)/);
          if (phone) current.phone = phone[1];
          const amount = t.match(/เก็บเงิน:\s*([\d,]+(?:\.\d+)?)/);
          if (amount) current.codAmount = Number(amount[1].replace(/,/g, ''));
          if (/COD$/.test(t)) current.paymentType = 'cod';
          inRecipient = false;
          continue;
        }
        if (/ไม่ต้องเก็บเงิน/.test(t)) { current.paymentType = 'prepaid'; inRecipient = false; continue; }
        if (/^COD$/.test(t)) { current.paymentType = 'cod'; continue; }

        if (inRecipient) {
          // Address line; "COD" may be trailing on the same row.
          const cleaned = t.replace(/\s+COD$/, '').trim();
          if (/\sCOD$/.test(t)) current.paymentType = 'cod';
          if (ADDRESS_HINT.test(cleaned)) current.address.push(cleaned);
          else if (cleaned) current.remark = [current.remark, cleaned].filter(Boolean).join(' ');
        }
      }
    }
    const last = finalize(current);
    if (last) orders.push(last);
  } finally {
    await doc.destroy();
  }
  return { orders, skippedPages };
}
