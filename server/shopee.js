// Shopee Open Platform (v2) order import.
// Credentials come from .env (never sent to the browser):
//   SHOPEE_PARTNER_ID, SHOPEE_PARTNER_KEY, SHOPEE_SHOP_ID, SHOPEE_ACCESS_TOKEN
//   SHOPEE_API_HOST (optional; default https://partner.shopeemobile.com,
//                    sandbox: https://partner.test-stable.shopeemobile.com)
import crypto from 'node:crypto';

const MAX_RANGE_SECONDS = 15 * 24 * 3600; // Shopee accepts at most 15 days per order-list call
const PAGE_SIZE = 100;
const DETAIL_BATCH = 50;

export function shopeeConfig() {
  const partnerId = String(process.env.SHOPEE_PARTNER_ID || '').trim();
  const partnerKey = String(process.env.SHOPEE_PARTNER_KEY || '').trim();
  const shopId = String(process.env.SHOPEE_SHOP_ID || '').trim();
  const accessToken = String(process.env.SHOPEE_ACCESS_TOKEN || '').trim();
  const host = String(process.env.SHOPEE_API_HOST || 'https://partner.shopeemobile.com').replace(/\/+$/, '');
  if (!partnerId || !partnerKey || !shopId || !accessToken) {
    return { error: 'ยังไม่ได้ตั้งค่า Shopee ใน .env (SHOPEE_PARTNER_ID, SHOPEE_PARTNER_KEY, SHOPEE_SHOP_ID, SHOPEE_ACCESS_TOKEN)' };
  }
  return { partnerId, partnerKey, shopId, accessToken, host };
}

// Shop-level API signature: HMAC-SHA256(partner_key, partner_id + path + timestamp + access_token + shop_id)
function sign(cfg, path, ts) {
  const base = `${cfg.partnerId}${path}${ts}${cfg.accessToken}${cfg.shopId}`;
  return crypto.createHmac('sha256', cfg.partnerKey).update(base).digest('hex');
}

async function shopeeGet(cfg, path, params) {
  const ts = Math.floor(Date.now() / 1000);
  const qs = new URLSearchParams({
    partner_id: cfg.partnerId,
    timestamp: String(ts),
    access_token: cfg.accessToken,
    shop_id: cfg.shopId,
    sign: sign(cfg, path, ts),
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });
  const res = await fetch(`${cfg.host}${path}?${qs}`);
  const body = await res.json().catch(() => ({}));
  if (body.error) {
    throw new Error(`Shopee: ${body.error}${body.message ? ` - ${body.message}` : ''}`);
  }
  return body.response || {};
}

// Bangkok date (YYYY-MM-DD) from a Shopee unix timestamp in seconds.
function bangkokDate(unixSeconds) {
  const d = new Date((Number(unixSeconds) || 0) * 1000 + 7 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// Turns one Shopee order into the shape used by the Sales Order import.
function normalizeOrder(o) {
  const addr = o.recipient_address || {};
  const items = (o.item_list || []).map((it) => {
    const qty = toNumber(it.model_quantity_purchased) || 1;
    const unitPrice = toNumber(it.model_discounted_price ?? it.model_original_price);
    const name = [it.item_name, it.model_name && it.model_name !== 'Default' ? it.model_name : ''].filter(Boolean).join(' - ');
    return {
      productName: name,
      productCode: String(it.model_sku || it.item_sku || ''),
      qty,
      unitPrice,
      amount: qty * unitPrice,
    };
  });
  return {
    shopeeOrderNo: String(o.order_sn),
    sodate: bangkokDate(o.create_time),
    customerName: String(addr.name || o.buyer_username || ''),
    customerPhone: String(addr.phone || ''),
    customerAddress: String(addr.full_address || ''),
    status: String(o.order_status || ''),
    items,
    shopeeTotal: toNumber(o.total_amount),
  };
}

// Returns normalized orders created between from/to (YYYY-MM-DD, Bangkok time, inclusive).
export async function fetchShopeeOrders(cfg, fromDate, toDate) {
  const start = Math.floor(new Date(`${fromDate}T00:00:00+07:00`).getTime() / 1000);
  const end = Math.floor(new Date(`${toDate}T23:59:59+07:00`).getTime() / 1000);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    throw new Error('ช่วงวันที่ไม่ถูกต้อง');
  }

  // 1) list order numbers, split into windows of at most 15 days
  const orderSns = [];
  for (let from = start; from <= end; from += MAX_RANGE_SECONDS) {
    const to = Math.min(from + MAX_RANGE_SECONDS - 1, end);
    let cursor = '';
    let more = true;
    while (more) {
      const params = { time_range_field: 'create_time', time_from: from, time_to: to, page_size: PAGE_SIZE };
      if (cursor) params.cursor = cursor;
      const r = await shopeeGet(cfg, '/api/v2/order/get_order_list', params);
      for (const o of r.order_list || []) orderSns.push(o.order_sn);
      more = Boolean(r.more);
      cursor = r.next_cursor || '';
      if (more && !cursor) break;
    }
  }

  // 2) fetch details in batches
  const orders = [];
  for (let i = 0; i < orderSns.length; i += DETAIL_BATCH) {
    const batch = orderSns.slice(i, i + DETAIL_BATCH);
    const r = await shopeeGet(cfg, '/api/v2/order/get_order_detail', {
      order_sn_list: batch.join(','),
      response_optional_fields: 'buyer_username,recipient_address,item_list,total_amount,order_status',
    });
    for (const o of r.order_list || []) {
      if (o.order_status === 'CANCELLED') continue;
      orders.push(normalizeOrder(o));
    }
  }
  return orders;
}
