import http from 'node:http';
import fs from 'node:fs';
import { COLLECTIONS, DB_PATH, loadCollection, saveCollection } from './db.js';
import { sendEmail, readStoredPdf } from './mailer.js';
import { sendToN8n, extractDraft, ocrWebhookConfig, OCR_MAX_BYTES, OCR_ALLOWED_TYPES } from './aiOcr.js';
import { sendChat, aiChatConfig } from './aiChat.js';

const PORT = Number(process.env.PORT || 3003);
const MAX_BODY = 20 * 1024 * 1024; // 20 MB

// Drafts sent from phones (mobile-ocr.html) wait here until the PC user loads them into AI-OCR.
const OCR_INBOX_PATH = new URL('../data/ocr-inbox.json', import.meta.url);
function readInbox() {
  try { return JSON.parse(fs.readFileSync(OCR_INBOX_PATH, 'utf8')); } catch { return []; }
}
function writeInbox(items) {
  fs.writeFileSync(OCR_INBOX_PATH, JSON.stringify(items, null, 2));
}

// Photos saved from phones (mobile-ocr.html) so the PC can send them to AI-OCR later.
const OCR_IMAGE_DIR = new URL('../data/ocr-images/', import.meta.url);
const OCR_IMAGE_INDEX = new URL('index.json', OCR_IMAGE_DIR);
function readImageIndex() {
  try { return JSON.parse(fs.readFileSync(OCR_IMAGE_INDEX, 'utf8')); } catch { return []; }
}
function writeImageIndex(items) {
  fs.mkdirSync(OCR_IMAGE_DIR, { recursive: true });
  fs.writeFileSync(OCR_IMAGE_INDEX, JSON.stringify(items, null, 2));
}
const IMAGE_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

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

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const match = url.pathname.match(/^\/api\/collections\/([A-Za-z]+)$/);

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, db: DB_PATH });
    }

    const docMatch = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
    if (docMatch && req.method === 'GET') {
      const pdf = readStoredPdf(decodeURIComponent(docMatch[1]));
      if (!pdf) return send(res, 404, { error: 'Document not found' });
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${docMatch[1]}"` });
      return res.end(pdf);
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
      const result = await sendChat({
        message,
        page: body.page,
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
      const payload = await sendToN8n({
        buffer,
        filename,
        mimeType: mimeType || 'application/octet-stream',
        companyId: String(req.headers['x-company-id'] || ''),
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
      fs.writeFileSync(new URL(`${id}${extension}`, OCR_IMAGE_DIR), buffer);
      const item = { id, ext: extension, mimeType: IMAGE_MIME[extension], filename, size: buffer.length, createdAt: new Date().toISOString() };
      writeImageIndex([...readImageIndex(), item]);
      return send(res, 200, { ok: true, item });
    }
    const imageItem = url.pathname.match(/^\/api\/ocr-images\/([^/]+)$/);
    if (imageItem && req.method === 'GET') {
      const id = decodeURIComponent(imageItem[1]);
      const meta = readImageIndex().find((i) => i.id === id);
      if (!meta) return send(res, 404, { error: 'ไม่พบรูปภาพ' });
      const data = fs.readFileSync(new URL(`${meta.id}${meta.ext}`, OCR_IMAGE_DIR));
      res.writeHead(200, { 'Content-Type': meta.mimeType, 'Content-Length': data.length });
      return res.end(data);
    }
    if (imageItem && req.method === 'DELETE') {
      const id = decodeURIComponent(imageItem[1]);
      const all = readImageIndex();
      const meta = all.find((i) => i.id === id);
      if (meta) {
        try { fs.unlinkSync(new URL(`${meta.id}${meta.ext}`, OCR_IMAGE_DIR)); } catch { /* already gone */ }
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

    if (url.pathname === '/api/email/send' && req.method === 'POST') {
      const payload = JSON.parse((await readBody(req)) || '{}');
      return send(res, 200, { ok: true, ...(await sendEmail(payload)) });
    }

    if (!match) return send(res, 404, { error: 'Not found' });

    const name = match[1];
    if (!COLLECTIONS.includes(name)) return send(res, 404, { error: `Unknown collection: ${name}` });

    // Scalar settings (e.g. a boolean toggle) are stored as a one-item collection.
    const SCALAR_COLLECTIONS = ['virtualJournalEnabled'];
    const isScalar = SCALAR_COLLECTIONS.includes(name);

    if (req.method === 'GET') {
      const result = loadCollection(name);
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
        return send(res, 200, saveCollection(name, [value]));
      }
      const items = JSON.parse(text || '[]');
      if (!Array.isArray(items)) return send(res, 400, { error: 'Body must be a JSON array' });
      return send(res, 200, saveCollection(name, items));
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

server.listen(PORT, () => {
  console.log(`EasyFlow API listening on http://localhost:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
});
