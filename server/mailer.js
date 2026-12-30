import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { loadCollection } from './db.js';
import { DOCS_DIR } from './media.js';

// Sent PDFs are kept in data/media/documents so they can be opened from the Purchase Orders list.
export { DOCS_DIR };
const SAFE_PDF_NAME = /^[A-Za-z0-9._-]+\.pdf$/;

export function readStoredPdf(name) {
  if (!SAFE_PDF_NAME.test(name)) return null;
  const file = path.join(DOCS_DIR, name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Reads the SMTP settings saved in Company Settings (collection "companySettings").
export async function getCompanyEmailSettings() {
  const { data } = await loadCollection('companySettings');
  return data[0] || {};
}

function buildTransport(s) {
  if (!s.smtpHost) throw httpError('SMTP Host ยังไม่ได้ตั้งค่าใน Company Settings', 400);
  const port = Number(s.smtpPort) || (s.smtpSecurity === 'ssl' ? 465 : s.smtpSecurity === 'none' ? 25 : 587);
  return nodemailer.createTransport({
    host: s.smtpHost,
    port,
    secure: s.smtpSecurity === 'ssl',          // SSL/TLS on connect (465)
    requireTLS: s.smtpSecurity === 'starttls', // upgrade with STARTTLS (587)
    ignoreTLS: s.smtpSecurity === 'none',
    auth: s.smtpUser ? { user: s.smtpUser, pass: s.smtpPassword || '' } : undefined,
    connectionTimeout: 15000,
  });
}

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

// Sends a plain email with arbitrary attachments using the Company Settings SMTP.
// attachments: [{ filename, content: Buffer, contentType }]
export async function sendPlainEmail({ to, subject, message, attachments = [] }) {
  const s = await getCompanyEmailSettings();
  const from = String(s.senderEmail || s.smtpUser || '').trim();
  if (!EMAIL_RE.test(from)) throw httpError('ยังไม่ได้ตั้ง Sender Email ใน Company Settings', 400);
  const transport = buildTransport(s);
  const senderName = (s.senderName || s.name_en || s.name_th || '').trim();
  return transport.sendMail({
    from: senderName ? { name: senderName, address: from } : from,
    to,
    subject,
    text: message,
    attachments,
  });
}

// payload: { to, from, subject, message, pdfBase64, filename }
// The PDF is generated in the browser from the Purchase Order print page and sent as base64.
export async function sendEmail(payload) {
  const s = await getCompanyEmailSettings();
  const to = String(payload.to || '').trim();
  if (!EMAIL_RE.test(to)) throw httpError('อีเมลผู้รับ (To) ไม่ถูกต้อง', 400);

  const from = String(payload.from || s.senderEmail || s.smtpUser || '').trim();
  if (!EMAIL_RE.test(from)) throw httpError('From ไม่ถูกต้อง หรือยังไม่ได้ตั้ง Sender Email ใน Company Settings', 400);

  const transport = buildTransport(s);
  const senderName = (s.senderName || s.name_en || s.name_th || '').trim();
  const cc = String(payload.cc || s.ccEmail || '').trim() || undefined;
  const replyTo = String(s.replyTo || '').trim() || undefined;

  const text = String(payload.message || '');
  const attachments = [];
  let pdfUrl = null;
  if (payload.pdfBase64) {
    const filename = String(payload.filename || 'purchase-order.pdf').replace(/[^A-Za-z0-9._-]/g, '_');
    const content = Buffer.from(String(payload.pdfBase64), 'base64');
    attachments.push({ filename, content, contentType: 'application/pdf' });
    pdfUrl = `/api/documents/${filename}`;
  }

  const info = await transport.sendMail({
    from: senderName ? { name: senderName, address: from } : from,
    to,
    cc,
    replyTo,
    subject: String(payload.subject || ''),
    text,
    attachments,
  });
  // Keep a copy only after the email was accepted by the SMTP server.
  if (attachments.length) {
    fs.mkdirSync(DOCS_DIR, { recursive: true });
    fs.writeFileSync(path.join(DOCS_DIR, attachments[0].filename), attachments[0].content);
  }
  return {
    messageId: info.messageId,
    accepted: info.accepted,
    attachments: attachments.map((a) => a.filename),
    pdfUrl,
  };
}
