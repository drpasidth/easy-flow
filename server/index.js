import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { buildDefaultChart } from './defaultChart.js';
import { COLLECTIONS, DB_LABEL, ready, loadCollection, saveCollection, tenantStore, tenantDbExists, listTenantDbIds, backupScope, assertTenantId } from './db.js';
import { sendEmail, sendPlainEmail, readStoredPdf } from './mailer.js';
import { requestOtp, resetPassword } from './passwordReset.js';
import { sendToN8n, extractDraft, ocrWebhookConfig, OCR_MAX_BYTES, OCR_ALLOWED_TYPES } from './aiOcr.js';
import { sendChat, aiChatConfig } from './aiChat.js';
import { OCR_IMAGE_DIR } from './media.js';
import { shopeeConfig, fetchShopeeOrders } from './shopee.js';
import { parseShopeeLabelsPdf } from './shopeePdf.js';
import { parseOrders365Pdf } from './orders365Pdf.js';

const PORT = Number(process.env.PORT || 3003);
const MAX_BODY = 20 * 1024 * 1024; // 20 MB
// Messages sent from the sidebar ("Developed by PS Evolution") are emailed here.
const SUPPORT_EMAIL = 'psevolutionth@gmail.com';

// Tenant Reset clears these (same list as server/reset-to-default.mjs). Contacts, products, users,
// currencies and company settings are kept.
const TENANT_TRANSACTION_COLLECTIONS = [
  'salesOrders',
  'quotations',
  'invoices',
  'receipts',
  'deliveryNotes',
  'purchaseOrders',
  'accountPayables',
  'journals',
  'stockMovements',
  'creditDebitNotes',
  'paymentOrders',
  'whtRecords',
  'incomeReceipts',
  'payrollRuns',
];

// True only for an owner account with role "superuser" and the matching password.
async function isSuperuserLogin(username, password) {
  const owner = await loadCollection('users');
  return owner.exists && owner.data.some((u) => u.role === 'superuser' && u.active !== false && u.username === username && u.password === password);
}

// Email parameters in companySettings. Only the superuser may change them.
const EMAIL_KEYS = ['senderName', 'senderEmail', 'replyTo', 'ccEmail', 'smtpHost', 'smtpPort', 'smtpSecurity', 'smtpUser', 'smtpPassword'];
// True when a save would change any email parameter. An empty smtpPassword means "keep the saved one".
function emailFieldsChanged(next, cur) {
  return EMAIL_KEYS.some((k) => {
    const a = String(next[k] ?? '').trim();
    if (k === 'smtpPassword') return a !== '' && a !== String(cur[k] ?? '');
    return a !== String(cur[k] ?? '').trim();
  });
}
// Hides the SMTP password from reads: the client only learns whether one is saved.
function withoutSmtpPassword(item) {
  if (!item || typeof item !== 'object') return item;
  const { smtpPassword, ...rest } = item;
  return { ...rest, smtpPasswordSet: Boolean(smtpPassword) };
}

// Drafts sent from phones (mobile-ocr.html) wait here until the PC user loads them into AI-OCR.
const OCR_INBOX_PATH = new URL('../data/ocr-inbox.json', import.meta.url);
function readInbox() {
  try { return JSON.parse(fs.readFileSync(OCR_INBOX_PATH, 'utf8')); } catch { return []; }
}
function writeInbox(items) {
  fs.writeFileSync(OCR_INBOX_PATH, JSON.stringify(items, null, 2));
}

// Photos saved from phones (mobile-ocr.html) so the PC can send them to AI-OCR later (data/media/ocr-images).
const OCR_IMAGE_INDEX = path.join(OCR_IMAGE_DIR, 'index.json');
function readImageIndex() {
  try { return JSON.parse(fs.readFileSync(OCR_IMAGE_INDEX, 'utf8')); } catch { return []; }
}
function writeImageIndex(items) {
  fs.mkdirSync(OCR_IMAGE_DIR, { recursive: true });
  fs.writeFileSync(OCR_IMAGE_INDEX, JSON.stringify(items, null, 2));
}
const IMAGE_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

// Creates or updates a pending tenant for a signup (trial request, membership application or slip).
// Records are matched by company + username so one applicant is not listed twice.
async function upsertTenant(b, extra) {
  const tenants = (await loadCollection('tenants')).data;
  const company = String(b.company || '').trim();
  const username = String(b.username || '').trim();
  const found = tenants.find((t) => t.company === company && t.username === username);
  // A blank value in a later request (e.g. the transfer-slip upload) keeps what was saved at sign-up,
  // so the Tax ID and other registration details are not erased.
  const keep = (key) => String(b[key] || '').trim() || (found && found[key]) || '';
  const fields = {
    company,
    address: keep('address'),
    vat: keep('vat'),
    contact: keep('contact'),
    mobile: keep('mobile'),
    email: keep('email'),
    username,
    ...extra,
  };
  // Kept so the superuser can see it in the Tenants tab. Only set when sent, so later updates don't clear it.
  if (b.password) fields.password = String(b.password);
  let rec = found;
  if (found) {
    Object.assign(found, fields);
  } else {
    rec = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...fields,
      status: 'pending', // pending | approved | rejected
      trialDays: 30,
      requestedAt: new Date().toISOString(),
      approvedAt: null,
      trialEndsAt: null,
    };
    tenants.push(rec);
  }
  await saveCollection('tenants', tenants);
  return rec;
}

// ---- Legal documents and acceptance audit trail (PDPA notice + Service Agreement) ----
// The text is read from disk at acceptance time, so the stored fingerprint is of the exact version the applicant saw.
const LEGAL_DIR = new URL('../public/legal/', import.meta.url);
const LEGAL_DOCS = {
  pdpa: { file: 'pdpa-notice.html', title: 'Personal Data Protection Notice' },
  agreement: { file: 'service-agreement.html', title: 'Service Agreement' },
};

function legalDocInfo(key) {
  const text = fs.readFileSync(new URL(LEGAL_DOCS[key].file, LEGAL_DIR), 'utf8');
  const version = (text.match(/data-version="([^"]+)"/) || [])[1] || 'unversioned';
  return {
    doc: key,
    title: LEGAL_DOCS[key].title,
    version,
    sha256: crypto.createHash('sha256').update(text).digest('hex'),
  };
}

// Both documents must be accepted, otherwise the sign-up is refused.
function checkLegalAcceptance(b) {
  const a = b.acceptance || {};
  if (a.pdpa !== true || a.agreement !== true) {
    return 'กรุณาอ่านและยอมรับ Personal Data Protection Notice และ Service Agreement ก่อนส่งข้อมูล';
  }
  return '';
}

// Append-only log (collection "legalAcceptances"). Each entry carries the hash of the previous one,
// so editing or deleting an earlier entry breaks the chain and can be detected.
async function recordLegalAcceptance(req, b, signupType, tenant) {
  const log = (await loadCollection('legalAcceptances')).data;
  const prevHash = log.length ? log[log.length - 1].hash : 'GENESIS';
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const entry = {
    seq: log.length + 1,
    acceptedAt: new Date().toISOString(),
    signupType,
    tenantId: tenant ? tenant.id : '',
    company: String(b.company || '').trim(),
    contact: String(b.contact || '').trim(),
    email: String(b.email || '').trim(),
    username: String(b.username || '').trim(),
    documents: [legalDocInfo('pdpa'), legalDocInfo('agreement')],
    ip: forwarded || req.socket.remoteAddress || '',
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
    prevHash,
  };
  entry.hash = crypto.createHash('sha256').update(JSON.stringify(entry)).digest('hex');
  await saveCollection('legalAcceptances', [...log, entry]);
  return entry;
}

// Owner account used when no owner user list has been saved yet (same as the client default).
const FALLBACK_OWNER = { id: 1, username: 'admin', password: 'admin1234', displayName: 'Administrator', role: 'admin', active: true };

// The tenant a data request belongs to, from the X-Tenant-Id header. null = owner database.
async function requestTenant(req) {
  const id = String(req.headers['x-tenant-id'] || '').trim();
  if (!id) return null;
  const tenant = (await loadCollection('tenants')).data.find((t) => t.id === id);
  if (!tenant || tenant.status === 'rejected') throw Object.assign(new Error('Tenant is not active'), { status: 403 });
  return tenant;
}

// Finds a login across the owner accounts and every tenant's own user list.
async function findLogin(username, password) {
  const owner = await loadCollection('users');
  const ownerUsers = owner.exists ? owner.data : [FALLBACK_OWNER];
  const hit = ownerUsers.find((u) => u.username === username && u.password === password);
  if (hit) return hit;
  const tenants = (await loadCollection('tenants')).data;
  for (const tenantId of await listTenantDbIds()) {
    const tenant = tenants.find((t) => t.id === tenantId);
    if (!tenant || tenant.status !== 'approved') continue; // only approved tenants can log in
    const users = (await tenantStore(tenantId).load('users')).data;
    const found = users.find((u) => u.username === username && u.password === password);
    if (found) return { ...found, tenantId };
  }
  return null;
}

// Username must be unique across the owner accounts and all tenants, since login is by username only.
async function usernameTaken(username) {
  const owner = await loadCollection('users');
  if (owner.exists && owner.data.some((u) => u.username === username)) return true;
  for (const tenantId of await listTenantDbIds()) {
    const users = (await tenantStore(tenantId).load('users')).data;
    if (users.some((u) => u.username === username)) return true;
  }
  return false;
}

function readBinary(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('ไฟล์ใหญ่เกิน 10 MB'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

// Raw bytes of the request body (used for PDF uploads).
function readBinaryBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const match = url.pathname.match(/^\/api\/collections\/([A-Za-z]+)$/);

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, db: DB_LABEL });
    }

    const docMatch = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
    if (docMatch && req.method === 'GET') {
      const pdf = readStoredPdf(decodeURIComponent(docMatch[1]));
      if (!pdf) return send(res, 404, { error: 'Document not found' });
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${docMatch[1]}"` });
      return res.end(pdf);
    }

    // Shopee orders for the Sales Order import. Query: from=YYYY-MM-DD & to=YYYY-MM-DD.
    if (url.pathname === '/api/shopee/orders' && req.method === 'GET') {
      const cfg = shopeeConfig();
      if (cfg.error) return send(res, 400, { error: cfg.error });
      try {
        const orders = await fetchShopeeOrders(cfg, url.searchParams.get('from') || '', url.searchParams.get('to') || '');
        return send(res, 200, { orders });
      } catch (err) {
        return send(res, 502, { error: err.message || 'ดึงข้อมูล Shopee ไม่สำเร็จ' });
      }
    }

    // Shopee shipping-label PDF (raw PDF body) -> orders for the Shopee import modal.
    if (url.pathname === '/api/shopee/pdf' && req.method === 'POST') {
      let buf;
      try {
        buf = await readBinaryBody(req);
      } catch (err) {
        return send(res, err.status || 400, { error: err.message });
      }
      if (buf.length < 5 || buf.toString('latin1', 0, 5) !== '%PDF-') {
        return send(res, 400, { error: 'ไฟล์ไม่ใช่ PDF' });
      }
      try {
        // 365 order PDFs first; if none are found, read the Shopee shipping-label format.
        const parsed365 = await parseOrders365Pdf(buf);
        if (parsed365.orders.length > 0) return send(res, 200, parsed365);
        const { orders, skippedPages } = await parseShopeeLabelsPdf(buf);
        return send(res, 200, { orders, skippedPages });
      } catch (err) {
        return send(res, 422, { error: `อ่าน PDF ไม่สำเร็จ: ${err.message}` });
      }
    }

    if (url.pathname === '/api/ai-chat/status' && req.method === 'GET') {
      const cfg = aiChatConfig();
      return send(res, 200, { configured: !cfg.error, error: cfg.error });
    }

    // Body: { message, page, accounts }. Returns { answer, journalDraft }.
    if (url.pathname === '/api/ai-chat' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      const message = String(body.message || '').trim();
      if (!message) return send(res, 400, { error: 'กรุณาพิมพ์คำถามก่อนส่ง' });
      const tenant = await requestTenant(req); // null for the owner
      const result = await sendChat({
        message,
        page: body.page,
        tenantId: tenant ? tenant.id : '',
        tenantName: tenant ? tenant.company || '' : '',
        username: String(req.headers['x-username'] || ''),
        accounts: Array.isArray(body.accounts) ? body.accounts.slice(0, 500) : [],
      });
      return send(res, 200, result);
    }

    if (url.pathname === '/api/ai-ocr/status' && req.method === 'GET') {
      const cfg = ocrWebhookConfig();
      return send(res, 200, { configured: !cfg.error, error: cfg.error });
    }

    // Raw file body; the file name and type come in headers. Returns a journal draft.
    if (url.pathname === '/api/ai-ocr' && req.method === 'POST') {
      const mimeType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const filename = decodeURIComponent(String(req.headers['x-filename'] || 'document'));
      const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
      if (!OCR_ALLOWED_TYPES.includes(mimeType) && !['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf'].includes(ext)) {
        return send(res, 400, { error: 'รองรับเฉพาะรูปภาพ (JPG/PNG/WEBP) หรือ PDF' });
      }
      const buffer = await readBinary(req, OCR_MAX_BYTES);
      if (buffer.length === 0) return send(res, 400, { error: 'ไฟล์ว่างเปล่า' });
      // The company id comes from the server-checked tenant, never from a client header.
      const tenant = await requestTenant(req); // null for the owner
      const payload = await sendToN8n({
        buffer,
        filename,
        mimeType: mimeType || 'application/octet-stream',
        companyId: tenant ? tenant.id : '',
        username: String(req.headers['x-username'] || ''),
      });
      const draft = extractDraft(payload);
      if (!draft) return send(res, 422, { error: 'OCR อ่านข้อมูลไม่ได้ — ลองถ่ายใหม่ให้ชัดขึ้น', raw: payload });
      return send(res, 200, { draft, raw: payload });
    }

    if (url.pathname === '/api/ocr-images' && req.method === 'GET') {
      return send(res, 200, { items: readImageIndex() });
    }
    if (url.pathname === '/api/ocr-images' && req.method === 'POST') {
      const mimeType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const filename = decodeURIComponent(String(req.headers['x-filename'] || 'photo.jpg'));
      const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
      const extension = IMAGE_MIME[ext] ? ext : Object.keys(IMAGE_MIME).find((k) => IMAGE_MIME[k] === mimeType);
      if (!extension) return send(res, 400, { error: 'รองรับเฉพาะรูปภาพ (JPG/PNG/WEBP/GIF)' });
      const buffer = await readBinary(req, OCR_MAX_BYTES);
      if (buffer.length === 0) return send(res, 400, { error: 'ไฟล์ว่างเปล่า' });
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      fs.mkdirSync(OCR_IMAGE_DIR, { recursive: true });
      fs.writeFileSync(path.join(OCR_IMAGE_DIR, `${id}${extension}`), buffer);
      const item = { id, ext: extension, mimeType: IMAGE_MIME[extension], filename, size: buffer.length, createdAt: new Date().toISOString() };
      writeImageIndex([...readImageIndex(), item]);
      return send(res, 200, { ok: true, item });
    }
    const imageItem = url.pathname.match(/^\/api\/ocr-images\/([^/]+)$/);
    if (imageItem && req.method === 'GET') {
      const id = decodeURIComponent(imageItem[1]);
      const meta = readImageIndex().find((i) => i.id === id);
      if (!meta) return send(res, 404, { error: 'ไม่พบรูปภาพ' });
      const data = fs.readFileSync(path.join(OCR_IMAGE_DIR, `${meta.id}${meta.ext}`));
      res.writeHead(200, { 'Content-Type': meta.mimeType, 'Content-Length': data.length });
      return res.end(data);
    }
    if (imageItem && req.method === 'DELETE') {
      const id = decodeURIComponent(imageItem[1]);
      const all = readImageIndex();
      const meta = all.find((i) => i.id === id);
      if (meta) {
        try { fs.unlinkSync(path.join(OCR_IMAGE_DIR, `${meta.id}${meta.ext}`)); } catch { /* already gone */ }
        writeImageIndex(all.filter((i) => i.id !== id));
      }
      return send(res, 200, { ok: true });
    }

    if (url.pathname === '/api/ocr-inbox' && req.method === 'GET') {
      return send(res, 200, { items: readInbox() });
    }
    if (url.pathname === '/api/ocr-inbox' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      if (!body.draft || typeof body.draft !== 'object') return send(res, 400, { error: 'ไม่มีข้อมูลร่างรายการ' });
      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        filename: String(body.filename || ''),
        draft: body.draft,
      };
      writeInbox([...readInbox(), item]);
      return send(res, 200, { ok: true, id: item.id });
    }
    const inboxItem = url.pathname.match(/^\/api\/ocr-inbox\/([^/]+)$/);
    if (inboxItem && req.method === 'DELETE') {
      writeInbox(readInbox().filter((i) => i.id !== decodeURIComponent(inboxItem[1])));
      return send(res, 200, { ok: true });
    }

    // Free-trial request from signup.html: notify the admin by email.
    if (url.pathname === '/api/signup/trial' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      const fields = ['company', 'address', 'contact', 'mobile', 'email', 'username']; // VAT is optional
      const missing = fields.filter((f) => !String(b[f] || '').trim());
      if (missing.length) return send(res, 400, { error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' });
      const notAccepted = checkLegalAcceptance(b);
      if (notAccepted) return send(res, 400, { error: notAccepted });
      const lines = [
        `New free trial request (${new Date().toISOString()})`,
        '',
        `Company name: ${b.company}`,
        `Address: ${b.address}`,
        `VAT registration no.: ${b.vat}`,
        `Contact person: ${b.contact}`,
        `Mobile phone: ${b.mobile}`,
        `Email: ${b.email}`,
        `Requested username: ${b.username}`,
      ];
      // Save the request as a pending tenant so the Admin Panel can approve it.
      const tenant = await upsertTenant(b, { kind: 'trial', plan: 'trial' });
      await recordLegalAcceptance(req, b, 'trial', tenant);

      await sendEmail({
        to: 'psevolutionth@gmail.com',
        subject: `Easy Flow free trial request: ${b.company}`,
        message: lines.join('\n'),
      });
      return send(res, 200, { ok: true });
    }

    // Membership application from signup.html: create a pending tenant right away.
    if (url.pathname === '/api/signup/membership' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      const fields = ['company', 'address', 'contact', 'mobile', 'email', 'username']; // VAT is optional
      const missing = fields.filter((f) => !String(b[f] || '').trim());
      if (missing.length) return send(res, 400, { error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' });
      const notAccepted = checkLegalAcceptance(b);
      if (notAccepted) return send(res, 400, { error: notAccepted });
      const plan = b.plan === 'biennial' ? 'biennial' : 'yearly';
      const tenant = await upsertTenant(b, { kind: 'membership', plan });
      await recordLegalAcceptance(req, b, 'membership', tenant);
      await sendEmail({
        to: 'psevolutionth@gmail.com',
        subject: `Easy Flow membership application (pay immediately): ${String(b.company).trim()}`,
        message: [
          `New membership application, pay immediately (${new Date().toISOString()})`,
          '',
          `Plan: ${plan === 'biennial' ? '9,000 THB / 2 years' : '4,788 THB / 1 year'}`,
          '',
          `Company name: ${b.company}`,
          `Address: ${b.address}`,
          `VAT registration no.: ${b.vat}`,
          `Contact person: ${b.contact}`,
          `Mobile phone: ${b.mobile}`,
          `Email: ${b.email}`,
          `Username: ${b.username}`,
          '',
          'The applicant is now on the payment page. The transfer slip will be emailed when uploaded.',
        ].join('\n'),
      });
      return send(res, 200, { ok: true });
    }

    // Transfer slip uploaded on payment.html: email it to the admin.
    if (url.pathname === '/api/signup/slip' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
      if (!ALLOWED[b.mimeType]) return send(res, 400, { error: 'รองรับเฉพาะไฟล์ JPG, PNG, WEBP หรือ PDF' });
      const content = Buffer.from(String(b.dataBase64 || ''), 'base64');
      if (!content.length) return send(res, 400, { error: 'ไม่พบไฟล์สลิป' });
      if (content.length > 5 * 1024 * 1024) return send(res, 413, { error: 'ไฟล์ใหญ่เกิน 5 MB' });
      const company = String(b.company || '').trim() || 'unknown';
      if (b.company && b.username) {
        await upsertTenant(b, { kind: 'membership', plan: b.plan === 'biennial' ? 'biennial' : 'yearly', paymentSlipAt: new Date().toISOString() });
      }
      const plan = b.plan === 'biennial' ? '9,000 THB / 2 years' : '4,788 THB / 1 year';
      const safeName = `transfer-slip-${company.replace(/[^A-Za-z0-9ก-๙]+/g, '_').slice(0, 40)}.${ALLOWED[b.mimeType]}`;
      await sendPlainEmail({
        to: 'psevolutionth@gmail.com',
        subject: `Easy Flow transfer slip: ${company}`,
        message: [
          `Transfer slip received (${new Date().toISOString()})`,
          '',
          `Company: ${company}`,
          `Username: ${b.username || '-'}`,
          `Email: ${b.email || '-'}`,
          `Plan: ${plan}`,
          `Amount: ${b.amount || '-'} THB`,
        ].join('\n'),
        attachments: [{ filename: safeName, content, contentType: b.mimeType }],
      });
      return send(res, 200, { ok: true });
    }

    if (url.pathname === '/api/email/send' && req.method === 'POST') {
      const payload = JSON.parse((await readBody(req)) || '{}');
      return send(res, 200, { ok: true, ...(await sendEmail(payload)) });
    }

    // Checks the superuser's username and password (used before email settings are changed).
    if (url.pathname === '/api/superuser/verify' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      if (!(await isSuperuserLogin(String(b.username || '').trim(), String(b.password || '')))) {
        return send(res, 403, { error: 'Superuser username or password is incorrect.' });
      }
      return send(res, 200, { ok: true });
    }

    // Message from the sidebar. It is always saved in the app (collection "supportMessages"),
    // then emailed to SUPPORT_EMAIL. If the email fails, the message is still kept and the reply says so.
    if (url.pathname === '/api/support-message' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      const name = String(b.name || '').trim().slice(0, 120);
      const email = String(b.email || '').trim().slice(0, 200);
      const message = String(b.message || '').trim();
      if (!message) return send(res, 400, { error: 'Please write a message.' });
      if (message.length > 5000) return send(res, 400, { error: 'Message is too long (max 5000 characters).' });
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'Your email address is not valid.' });

      const item = {
        id: `sm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        createdAt: new Date().toISOString(),
        name,
        email,
        message,
        emailed: false,
        emailError: '',
      };
      try {
        await sendEmail({
          to: SUPPORT_EMAIL,
          subject: `Easy Flow message from ${name || email || 'a user'}`,
          message: [`Name: ${name || '-'}`, `Email: ${email || '-'}`, `Sent: ${item.createdAt}`, '', message].join('\n'),
        });
        item.emailed = true;
      } catch (err) {
        item.emailError = String(err.message || err).slice(0, 300);
      }
      await saveCollection('supportMessages', [...(await loadCollection('supportMessages')).data, item]);
      return send(res, 200, { ok: true, id: item.id, emailed: item.emailed, emailError: item.emailError });
    }

    // Forgot password: step 1 checks username + email and emails an OTP; step 2 checks the OTP and sets the new password.
    if (url.pathname === '/api/auth/forgot/request' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      return send(res, 200, await requestOtp(b));
    }
    if (url.pathname === '/api/auth/forgot/reset' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      return send(res, 200, await resetPassword(b));
    }

    // Login: checks the owner accounts first, then each approved tenant's users.
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      const found = await findLogin(String(b.username || '').trim(), String(b.password || ''));
      if (!found) return send(res, 401, { error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      const { password, ...user } = found;
      return send(res, 200, { user });
    }

    // Tenant Reset (superuser only). Body: { username, password } of the superuser.
    // Backs up the tenant database, replaces its chart with the default (opening balances 0),
    // and clears all transactions. Users, contacts, products, currencies and company settings are kept.
    const tenantReset = url.pathname.match(/^\/api\/tenants\/([^/]+)\/reset$/);
    if (tenantReset && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)) || '{}');
      if (!(await isSuperuserLogin(String(b.username || '').trim(), String(b.password || '')))) {
        return send(res, 403, { error: 'Only the superuser can reset a tenant. Check the username and password.' });
      }
      const tenantId = decodeURIComponent(tenantReset[1]);
      const tenant = (await loadCollection('tenants')).data.find((t) => t.id === tenantId);
      if (!tenant) return send(res, 404, { error: 'Tenant not found' });
      if (!(await tenantDbExists(tenantId))) return send(res, 404, { error: 'This tenant has no database yet' });
      const store = tenantStore(tenantId);
      const backupFile = await backupScope(tenantId, tenantId);
      const chart = buildDefaultChart().map((a) => ({ ...a, openingBalance: 0 }));
      await store.save('accounts', chart);
      for (const name of TENANT_TRANSACTION_COLLECTIONS) await store.save(name, []);
      console.log(`Tenant ${tenantId} (${tenant.company}) reset by superuser ${String(b.username).trim()}. Backup: data/backups/${backupFile}`);
      return send(res, 200, {
        ok: true,
        backup: backupFile,
        accounts: chart.length,
        cleared: TENANT_TRANSACTION_COLLECTIONS,
      });
    }

    // Start a new business (tenant admin only). Body: { username, password } of the signed-in admin.
    // Backs up the company database, sets the chart to the default (opening balances 0) and clears
    // all other data. Kept: the company's users (so logins still work) and company settings.
    if (url.pathname === '/api/tenant/reset' && req.method === 'POST') {
      const tenant = await requestTenant(req);
      if (!tenant) return send(res, 403, { error: 'Start new business is only available inside a company.' });
      const b = JSON.parse((await readBody(req)) || '{}');
      const store = tenantStore(tenant.id);
      const users = (await store.load('users')).data;
      const admin = users.find((u) => u.username === String(b.username || '').trim()
        && u.password === String(b.password || '') && u.active !== false);
      if (!admin || admin.role !== 'admin') {
        return send(res, 403, { error: 'Only an admin of this company can start a new business. Check the password.' });
      }
      const backupFile = await backupScope(tenant.id, tenant.id);
      const chart = buildDefaultChart().map((a) => ({ ...a, openingBalance: 0 }));
      await store.save('accounts', chart);
      const KEEP = new Set(['accounts', 'users', 'companySettings', 'tenants', 'legalAcceptances', 'sessionSettings', 'supportMessages']);
      const cleared = COLLECTIONS.filter((name) => !KEEP.has(name));
      for (const name of cleared) await store.save(name, []);
      console.log(`Tenant ${tenant.id} (${tenant.company}) started a new business by admin ${admin.username}. Backup: data/backups/${backupFile}`);
      return send(res, 200, { ok: true, backup: backupFile, accounts: chart.length, cleared });
    }

    // Creates the tenant's own database (fresh, empty) and its first admin user. Body: { user: { username, password, displayName } }.
    const provision = url.pathname.match(/^\/api\/tenants\/([^/]+)\/provision$/);
    if (provision && req.method === 'POST') {
      const tenantId = decodeURIComponent(provision[1]);
      const tenant = (await loadCollection('tenants')).data.find((t) => t.id === tenantId);
      if (!tenant) return send(res, 404, { error: 'Tenant not found' });
      const b = JSON.parse((await readBody(req)) || '{}');
      const store = tenantStore(tenantId);
      // Company Settings start from the tenant's own registration details (empty fields stay empty,
      // so the owner's default company details do not leak into the tenant's documents).
      if (!(await store.load('companySettings')).exists) {
        await store.save('companySettings', [{
          name_th: tenant.company || '',
          name_en: tenant.company || '',
          address_th: tenant.address || '',
          address_en: tenant.address || '',
          taxId: tenant.vat || '',
          phone: tenant.mobile || '',
        }]);
      }
      // New tenants start with the default chart of accounts from chart_of_accounts.csv.
      if (!(await store.load('accounts')).exists) await store.save('accounts', buildDefaultChart());
      const u = b.user || {};
      if (u.username) {
        const username = String(u.username).trim();
        const current = (await store.load('users')).data;
        if (current.some((x) => x.username === username)) {
          // Already set up (e.g. a retry): nothing more to do.
        } else {
          if (await usernameTaken(username)) return send(res, 409, { error: `username "${username}" is already used` });
          await store.save('users', [...current, {
            id: Date.now(),
            username,
            password: String(u.password || ''),
            displayName: String(u.displayName || username),
            role: 'admin', // the tenant owns its company data, so it gets full access
            active: true,
            tenantId,
          }]);
        }
      }
      return send(res, 200, { ok: true, database: `scope:${assertTenantId(tenantId)}` });
    }

    if (!match) return send(res, 404, { error: 'Not found' });

    const name = match[1];
    if (!COLLECTIONS.includes(name)) return send(res, 404, { error: `Unknown collection: ${name}` });
    // The acceptance log is written only by the sign-up endpoints, never replaced by a client.
    if (name === 'legalAcceptances' && req.method !== 'GET') return send(res, 403, { error: 'The acceptance log is append-only' });

    // Tenants: data goes to the tenant's own database. The tenant list stays with the owner,
    // so a tenant can only read its own record.
    const tenant = await requestTenant(req);
    if (tenant && name === 'tenants') {
      if (req.method !== 'GET') return send(res, 403, { error: 'Not allowed for tenants' });
      const own = (await loadCollection('tenants')).data.filter((t) => t.id === tenant.id);
      return send(res, 200, { exists: true, data: own });
    }
    // Session timeout is one setting for the whole system, so it always lives in the owner database.
    const store = tenant && name !== 'sessionSettings' ? tenantStore(tenant.id) : { load: loadCollection, save: saveCollection };

    // Scalar settings (e.g. a boolean toggle) are stored as a one-item collection.
    const SCALAR_COLLECTIONS = ['virtualJournalEnabled', 'sessionSettings', 'payrollSettings', 'productionSettings'];
    const isScalar = SCALAR_COLLECTIONS.includes(name);

    if (req.method === 'GET') {
      const result = await store.load(name);
      if (name === 'companySettings') result.data = result.data.map(withoutSmtpPassword);
      if (isScalar && result.exists) {
        if (result.data.length === 0) return send(res, 200, { exists: false, data: null });
        return send(res, 200, { exists: true, data: result.data[0] });
      }
      return send(res, 200, result);
    }

    if (req.method === 'PUT') {
      const text = await readBody(req);
      if (isScalar) {
        const value = JSON.parse(text || 'null');
        return send(res, 200, await store.save(name, [value]));
      }
      const items = JSON.parse(text || '[]');
      if (!Array.isArray(items)) return send(res, 400, { error: 'Body must be a JSON array' });
      if (name === 'companySettings') {
        if (items.length !== 1) return send(res, 400, { error: 'Company settings must be a single record' });
        const cur = (await store.load(name)).data[0] || {};
        const next = { ...items[0] };
        const changed = emailFieldsChanged(next, cur);
        // Email parameters: only the superuser (username + password sent in headers) may change them.
        // A save without superuser credentials keeps the saved email values (so other fields still save);
        // a save with wrong credentials is refused.
        const suName = String(req.headers['x-superuser-username'] || '').trim();
        const suPass = String(req.headers['x-superuser-password'] || '');
        const superOk = changed && (await isSuperuserLogin(suName, suPass));
        if (changed && !superOk && suName) return send(res, 403, { error: 'Superuser username or password is incorrect.' });
        for (const k of EMAIL_KEYS) {
          if (!superOk || next[k] === undefined || (k === 'smtpPassword' && next[k] === '')) next[k] = cur[k];
        }
        delete next.smtpPasswordSet;
        return send(res, 200, await store.save(name, [next]));
      }
      return send(res, 200, await store.save(name, items));
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error(err);
    send(res, err.status || 500, { error: err.message });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Another EasyFlow API server may be running.`);
    console.error('Stop it, or start this one on another port, e.g. set PORT=3003 (and update the proxy in vite.config.js).');
    process.exit(1);
  }
  throw err;
});

// Stop here with a clear message if PostgreSQL is not reachable or DATABASE_EASYFLOW is wrong.
try {
  await ready;
} catch (err) {
  console.error(`Cannot connect to PostgreSQL (${DB_LABEL}): ${err.message}`);
  process.exit(1);
}

// Optional IP to listen on: `npm run server -- 192.168.1.10`. Without it the server listens on all interfaces.
const HOST = process.argv[2] || '';
if (HOST && !net.isIPv4(HOST)) {
  console.error(`Invalid IP address: "${HOST}". Usage: npm run server -- <ipv4>  (e.g. npm run server -- 192.168.1.10)`);
  process.exit(1);
}

server.listen(PORT, HOST || undefined, () => {
  console.log(`EasyFlow API listening on http://${HOST || 'localhost'}:${PORT}`);
  console.log(`PostgreSQL database: ${DB_LABEL}`);
});
