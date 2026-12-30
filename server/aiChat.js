// AI Chat: send a question (plus the chart of accounts) to an n8n webhook and return
// either a text answer or a suggested journal draft. Mirrors biz-flow's ai_chat_view.

export function aiChatConfig() {
  const raw = (process.env.N8N_AI_CHAT_WEBHOOK_URL || '').trim();
  const allowInsecure = process.env.ALLOW_INSECURE_OCR_WEBHOOK === 'true';
  if (!raw) return { url: '', error: 'ยังไม่ได้ตั้งค่า AI Chat webhook — ตั้งค่า N8N_AI_CHAT_WEBHOOK_URL ในไฟล์ .env' };
  const lower = raw.toLowerCase();
  if (lower.startsWith('http://') && !allowInsecure) {
    return { url: '', error: 'ปฏิเสธ webhook แบบ http:// — กรุณาใช้ https:// หรือ ALLOW_INSECURE_OCR_WEBHOOK=true (ทดสอบเท่านั้น)' };
  }
  if (!lower.startsWith('https://') && !(lower.startsWith('http://') && allowInsecure)) {
    return { url: '', error: 'URL ของ AI Chat webhook ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://' };
  }
  return { url: raw, error: '' };
}

// Today's date in Thailand (YYYY-MM-DD). Sent to the AI so it does not guess the year or date.
export function todayBangkok() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

const num2 = (v) => {
  const n = Number(String(v ?? 0).replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

// Accepts a journal either as {action:{type:'journal_draft',lines}} or as top-level lines.
function toJournalDraft(payload) {
  let action = payload.action;
  if (typeof action === 'string') {
    try { action = JSON.parse(action); } catch { action = null; }
  }
  const source = action && Array.isArray(action.lines) ? action : (Array.isArray(payload.lines) ? payload : null);
  if (!source) return null;
  const lines = source.lines.map((l) => ({
    code: String(l.account_code || l.code || l.account || '').trim(),
    description: String(l.description || ''),
    debit: num2(l.debit),
    credit: num2(l.credit),
  })).filter((l) => l.code && (l.debit || l.credit));
  if (!lines.length) return null;
  const rawDate = String(source.date || '').slice(0, 10);
  return {
    // Only accept a real YYYY-MM-DD date. Anything else is left empty so the app uses today's date.
    date: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '',
    description: String(source.description || ''),
    lines,
  };
}

// Sends the message to n8n and returns { answer, journalDraft }.
export async function sendChat({ message, page, tenantId = '', tenantName = '', username, accounts = [] }) {
  const { url, error } = aiChatConfig();
  if (error) throw Object.assign(new Error(error), { status: 400 });

  const today = todayBangkok();
  const payload = {
    message,
    today,
    page: page || '',
    tenant: { id: tenantId, name: tenantName }, // empty id = owner database
    user: { username: username || '' },
    source: 'easy-flow-ai-chat',
    allow_actions: ['journal_draft'],
    system_prompt: `Today is ${today} (Asia/Bangkok). If the user does not state a date, use exactly ${today}. Never invent or reuse an old date. When the user asks to record a transaction, reply with action {type:"journal_draft", date:"YYYY-MM-DD", description, lines:[{account_code, description, debit, credit}]}. Debits must equal credits. Use only account codes from accounts.`,
    accounts,
  };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (err) {
    throw Object.assign(new Error(`เชื่อมต่อ n8n ไม่สำเร็จ: ${err.message}`), { status: 502 });
  }
  const raw = await res.text();
  if (!res.ok) throw Object.assign(new Error(`n8n webhook error (${res.status}): ${raw.slice(0, 500)}`), { status: 502 });
  if (raw.trimStart().startsWith('<')) {
    throw Object.assign(new Error('n8n ตอบกลับเป็น HTML — ตรวจว่า workflow เปิด Active และใช้ Production Webhook'), { status: 502 });
  }

  let parsed;
  try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = { answer: raw }; }
  if (Array.isArray(parsed) && parsed.length) parsed = parsed[0];
  if (!parsed || typeof parsed !== 'object') parsed = { answer: String(parsed ?? '') };

  const journalDraft = toJournalDraft(parsed);
  const answer = findAnswerText(parsed) || (journalDraft ? journalDraft.description : '');
  if (!answer && !journalDraft) {
    console.warn('[ai-chat] n8n response had no answer text. Raw response:', raw.slice(0, 1000));
    return { answer: 'ไม่มีคำตอบจาก AI', journalDraft: null };
  }
  return { answer: answer || 'ไม่มีคำตอบจาก AI', journalDraft };
}

// Looks for the answer text in the usual n8n shapes: {output}, {json:{...}}, [{json:{...}}],
// {output:{text}}, {response}, {reply}, or a JSON string containing any of these.
const ANSWER_KEYS = ['answer', 'output', 'text', 'message', 'response', 'reply', 'content', 'result', 'data', 'body', 'json'];
function findAnswerText(value, depth = 0) {
  if (depth > 6 || value == null) return '';
  if (typeof value === 'string') {
    const s = value.trim();
    if ((s.startsWith('{') || s.startsWith('[')) && depth < 6) {
      try { const inner = findAnswerText(JSON.parse(s), depth + 1); if (inner) return inner; } catch { /* plain text */ }
    }
    return s;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const t = findAnswerText(item, depth + 1);
      if (t) return t;
    }
    return '';
  }
  if (typeof value === 'object') {
    for (const key of ANSWER_KEYS) {
      if (key in value) {
        const t = findAnswerText(value[key], depth + 1);
        if (t) return t;
      }
    }
  }
  return '';
}
