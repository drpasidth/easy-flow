import crypto from 'node:crypto';
import { loadCollection, saveCollection, tenantStore, listTenantDbIds } from './db.js';
import { sendPlainEmail } from './mailer.js';

// Forgot-password flow:
//   1. requestOtp: checks that the username and email match an active account, then emails a 6-digit OTP.
//   2. resetPassword: checks the OTP and saves the new password.
// Pending OTPs are kept in memory only. They expire after 10 minutes and are lost if the server restarts.

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const MIN_PASSWORD_LENGTH = 6;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const pending = new Map(); // username -> { hash, expiresAt, sentAt, attempts }

const httpError = (message, status) => Object.assign(new Error(message), { status });
const norm = (s) => String(s || '').trim();
const sameEmail = (a, b) => norm(a).toLowerCase() === norm(b).toLowerCase();
const hashOtp = (username, otp) => crypto.createHash('sha256').update(`${username}:${otp}`).digest('hex');
const maskEmail = (email) => email.replace(/^(.{1,2}).*(@.*)$/, (_, head, domain) => `${head}***${domain}`);

// Finds the account for a username: the owner accounts first, then users of approved tenants.
// `email` is the address on file. A tenant user without its own email uses the tenant's registration email.
async function locateAccount(username) {
  const owner = (await loadCollection('users')).data;
  const ownerIndex = owner.findIndex((u) => u.username === username);
  if (ownerIndex >= 0) {
    return {
      users: owner,
      index: ownerIndex,
      email: norm(owner[ownerIndex].email),
      save: (list) => saveCollection('users', list),
    };
  }
  const tenants = (await loadCollection('tenants')).data;
  for (const tenantId of await listTenantDbIds()) {
    const tenant = tenants.find((t) => t.id === tenantId);
    if (!tenant || tenant.status !== 'approved') continue;
    const store = tenantStore(tenantId);
    const users = (await store.load('users')).data;
    const index = users.findIndex((u) => u.username === username);
    if (index >= 0) {
      const own = norm(users[index].email);
      const fallback = tenant.username === username ? norm(tenant.email) : '';
      return {
        users,
        index,
        email: own || fallback,
        save: (list) => store.save('users', list),
      };
    }
  }
  return null;
}

// Step 1. Checks username + email, then sends the OTP to the email on file.
export async function requestOtp(body) {
  const username = norm(body.username);
  const email = norm(body.email);
  if (!username || !email) throw httpError('กรุณากรอกชื่อผู้ใช้และอีเมล', 400);
  if (!EMAIL_RE.test(email)) throw httpError('รูปแบบอีเมลไม่ถูกต้อง', 400);

  const account = await locateAccount(username);
  const user = account && account.users[account.index];
  if (!account || !user.password) {
    throw httpError('ไม่พบชื่อผู้ใช้นี้ในระบบ', 404);
  }
  if (user.active === false) throw httpError('บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อผู้ดูแลระบบ', 403);
  if (!account.email) throw httpError('บัญชีนี้ยังไม่ได้ตั้งอีเมลไว้ กรุณาติดต่อผู้ดูแลระบบเพื่อรีเซ็ตรหัสผ่าน', 400);
  if (!sameEmail(account.email, email)) throw httpError('อีเมลนี้ไม่ตรงกับบัญชีในระบบ', 404);

  const prev = pending.get(username);
  if (prev && Date.now() - prev.sentAt < OTP_COOLDOWN_MS) {
    throw httpError('ส่ง OTP ไปแล้ว กรุณารอสักครู่แล้วลองใหม่', 429);
  }

  const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await sendPlainEmail({
    to: account.email,
    subject: 'Easy Flow: รหัส OTP สำหรับตั้งรหัสผ่านใหม่',
    message: [
      `สวัสดี ${user.displayName || username},`,
      '',
      `รหัส OTP สำหรับตั้งรหัสผ่านใหม่ของคุณคือ: ${otp}`,
      'รหัสนี้มีอายุ 10 นาที และใช้ได้ครั้งเดียว',
      '',
      'หากคุณไม่ได้ขอตั้งรหัสผ่านใหม่ กรุณาเพิกเฉยต่ออีเมลนี้',
    ].join('\n'),
  });

  const now = Date.now();
  pending.set(username, { hash: hashOtp(username, otp), expiresAt: now + OTP_TTL_MS, sentAt: now, attempts: 0 });
  return { ok: true, email: maskEmail(account.email), expiresInMinutes: OTP_TTL_MS / 60000 };
}

// Step 2. Checks the OTP and saves the new password.
export async function resetPassword(body) {
  const username = norm(body.username);
  const otp = norm(body.otp);
  const newPassword = String(body.newPassword || '');
  if (!username || !otp) throw httpError('กรุณากรอก OTP', 400);
  if (newPassword.length < MIN_PASSWORD_LENGTH) throw httpError(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`, 400);

  const entry = pending.get(username);
  if (!entry) throw httpError('ยังไม่ได้ขอ OTP หรือ OTP หมดอายุ กรุณาขอรหัสใหม่', 400);
  if (Date.now() > entry.expiresAt) {
    pending.delete(username);
    throw httpError('OTP หมดอายุแล้ว กรุณาขอรหัสใหม่', 400);
  }
  if (entry.attempts >= OTP_MAX_ATTEMPTS) {
    pending.delete(username);
    throw httpError('ใส่ OTP ผิดเกินกำหนด กรุณาขอรหัสใหม่', 429);
  }
  const given = Buffer.from(hashOtp(username, otp));
  const expected = Buffer.from(entry.hash);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    entry.attempts += 1;
    const left = OTP_MAX_ATTEMPTS - entry.attempts;
    throw httpError(left > 0 ? `OTP ไม่ถูกต้อง (เหลือ ${left} ครั้ง)` : 'OTP ไม่ถูกต้อง กรุณาขอรหัสใหม่', 400);
  }

  const account = await locateAccount(username);
  if (!account) throw httpError('ไม่พบชื่อผู้ใช้นี้ในระบบ', 404);
  account.users[account.index] = { ...account.users[account.index], password: newPassword };
  await account.save(account.users);
  pending.delete(username);
  console.log(`Password reset for user ${username} via email OTP.`);
  return { ok: true };
}
