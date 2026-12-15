// AI-OCR: send a receipt / tax invoice image or PDF to an n8n webhook and turn the reply
// into a balanced journal draft. Ported from biz-flow/accounting/ai_ocr_views.py.

export const OCR_MAX_BYTES = 10 * 1024 * 1024;
export const OCR_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

export function ocrWebhookConfig() {
  const raw = (process.env.N8N_INVOICE_OCR_WEBHOOK_URL || '').trim();
  const allowInsecure = process.env.ALLOW_INSECURE_OCR_WEBHOOK === 'true';
  if (!raw) return { url: '', error: 'ยังไม่ได้ตั้งค่า AI-OCR webhook — ตั้งค่า N8N_INVOICE_OCR_WEBHOOK_URL ในตัวแปรสภาพแวดล้อม' };
  const lower = raw.toLowerCase();
  if (lower.startsWith('http://') && !allowInsecure) {
    return { url: '', error: 'ปฏิเสธ webhook แบบ http:// — กรุณาใช้ https:// หรือ ALLOW_INSECURE_OCR_WEBHOOK=true (ทดสอบเท่านั้น)' };
  }
  if (!lower.startsWith('https://') && !(lower.startsWith('http://') && allowInsecure)) {
    return { url: '', error: 'URL ของ OCR webhook ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://' };
  }
  return { url: raw, error: '' };
}

// Sends the file to n8n and returns the parsed JSON payload (or throws with a Thai message).
export async function sendToN8n({ buffer, filename, mimeType, companyId, username }) {
  const { url, error } = ocrWebhookConfig();
  if (error) throw Object.assign(new Error(error), { status: 400 });

  const requestId = String(Math.floor(Math.random() * 1e12));
  const form = new FormData();
  form.append('source_filename', filename);
  form.append('mime_type', mimeType);
  form.append('company_id', companyId || 'DEFAULT_TENANT'); // tenant id, or DEFAULT_TENANT for the owner
  form.append('request_id', requestId);
  form.append('source', 'easy-flow-ai-ocr');
  form.append('username', username || '');
  // One binary part only (n8n processes every item it receives).
  form.append('data', new Blob([buffer], { type: mimeType }), filename);

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      body: form,
      headers: { Accept: 'application/json, text/plain, */*', 'X-Request-Id': requestId },
      signal: AbortSignal.timeout(120_000),
    });
  } catch (err) {
    throw Object.assign(new Error(`เชื่อมต่อ n8n ไม่สำเร็จ: ${err.message}`), { status: 502 });
  }
  const raw = await res.text();
  if (!res.ok) {
    throw Object.assign(new Error(`n8n webhook error (${res.status}): ${raw.slice(0, 500)}`), { status: 502 });
  }
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('<')) {
    throw Object.assign(new Error('n8n ตอบกลับเป็น HTML — ตรวจว่า workflow เปิด Active และใช้ Production Webhook'), { status: 502 });
  }
  let parsed;
  try {
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    return { raw };
  }
  if (Array.isArray(parsed) && parsed.length) parsed = parsed[0];
  if (!parsed || typeof parsed !== 'object') parsed = { data: parsed };
  return parsed;
}

const num2 = (v) => {
  const n = Number(String(v ?? 0).replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

// Port of _invoice_draft_action: n8n `draft` / `mas_response.mapped_entry` -> balanced lines.
export function buildDraft(payload) {
  let draft = payload?.draft;
  if (!draft || typeof draft !== 'object') draft = payload?.mas_response?.mapped_entry;
  if (!draft || typeof draft !== 'object') return null;

  let subtotal = num2(draft.subtotal);
  const vat = num2(draft.vat_amount);
  let total = num2(draft.total_amount);
  if (total <= 0) total = subtotal + vat;
  if (subtotal <= 0 && total > vat) subtotal = total - vat;
  if (total <= 0 || subtotal < 0 || vat < 0) return null;

  const vendor = String(draft.vendor_name || '').trim();
  const invoiceNo = String(draft.invoice_number || '').trim();
  const description = ['AI-OCR ซื้อสินค้า/บริการ', vendor, invoiceNo ? `ใบกำกับ ${invoiceNo}` : '']
    .filter(Boolean).join(' - ');
  const itemText = (Array.isArray(draft.line_items) ? draft.line_items : [])
    .map((i) => String(i?.description || '').trim()).filter(Boolean).join(', ');
  const debitAccount = String(draft.suggested_debit_account || 'Purchases').trim();
  const creditAccount = String(draft.suggested_credit_account || '').trim()
    || (String(draft.payment_terms || '').toLowerCase() === 'cash' ? 'Cash' : 'Accounts Payable');

  const lines = [];
  if (subtotal) lines.push({ account: debitAccount, description: itemText || description, debit: subtotal, credit: 0 });
  if (vat) lines.push({ account: 'Input VAT', description: `ภาษีซื้อ ${invoiceNo}`.trim(), debit: vat, credit: 0 });
  lines.push({ account: creditAccount, description, debit: 0, credit: total });

  return {
    date: String(draft.invoice_date || '').slice(0, 10),
    description,
    vendorName: vendor,
    vendorTaxId: String(draft.vendor_tax_id || ''),
    invoiceNumber: invoiceNo,
    subtotal, vat, total,
    lines,
  };
}

// Accepts the n8n reply in the shapes biz-flow supports; returns a draft or null.
export function extractDraft(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const fromInvoice = buildDraft(payload);
  if (fromInvoice) return fromInvoice;
  let action = payload.action;
  if (typeof action === 'string') {
    try { action = JSON.parse(action); } catch { action = null; }
  }
  const lines = payload.lines || payload.journal_lines || payload.entries;
  if (action && Array.isArray(action.lines)) {
    return { date: action.date || '', description: action.description || '', vendorName: '', vendorTaxId: '', invoiceNumber: '', lines: action.lines.map(normLine) };
  }
  if (Array.isArray(lines) && lines.length) {
    return {
      date: String(payload.date || payload.invoice_date || payload.doc_date || '').slice(0, 10),
      description: payload.description || payload.memo || payload.vendor_name || 'AI-OCR draft',
      vendorName: payload.vendor_name || '', vendorTaxId: '', invoiceNumber: '',
      lines: lines.map(normLine),
    };
  }
  return null;
}

function normLine(l) {
  return {
    account: String(l.account || l.code || l.account_name || ''),
    description: String(l.description || ''),
    debit: num2(l.debit),
    credit: num2(l.credit),
  };
}
