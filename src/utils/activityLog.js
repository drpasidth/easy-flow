// Activity log: records logins, logouts and data changes.
// Entries are appended to the "activityLog" collection through the API.
// Writes are serialized so concurrent saves do not overwrite each other.

const SESSION_KEY = 'easyflow.session';
const COLLECTION = 'activityLog';
const MAX_ENTRIES = 5000; // oldest entries are dropped beyond this
const MAX_CHANGES_PER_SAVE = 50; // a single save can touch many records; cap what is logged

export const getSessionUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
};

let queue = Promise.resolve();

// entries: [{ action, module, ref?, detail? }]. user: { username, displayName } (defaults to the current session).
export function recordActivities(entries, user = getSessionUser()) {
  if (!entries.length) return;
  const at = new Date().toISOString();
  const rows = entries.map((e, i) => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${i}`,
    at,
    username: user?.username || '',
    displayName: user?.displayName || user?.username || '',
    ref: '',
    detail: '',
    ...e,
  }));
  queue = queue
    .then(async () => {
      const res = await fetch(`/api/collections/${COLLECTION}`);
      if (!res.ok) throw new Error(`Load activity log failed: HTTP ${res.status}`);
      const cur = await res.json();
      const list = cur.exists && Array.isArray(cur.data) ? cur.data : [];
      const next = [...list, ...rows].slice(-MAX_ENTRIES);
      const put = await fetch(`/api/collections/${COLLECTION}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (!put.ok) throw new Error(`Save activity log failed: HTTP ${put.status}`);
    })
    .catch((err) => console.error(err));
}

const keyOf = (r) => String(r?.id ?? r?.no ?? r?.code ?? r?.username ?? '');
const labelOf = (r) => String(r?.no || r?.code || r?.username || r?.name || r?.nameTh || r?.customerName || r?.id || '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Field names that differ (values are not logged, so passwords and amounts stay out of the log).
const changedFields = (a, b) => {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter((k) => !same(a?.[k], b?.[k]));
};

// Works out create / update / delete entries for one collection.
export function diffEntries(name, prev, next) {
  if (same(prev, next)) return [];
  if (!Array.isArray(prev) || !Array.isArray(next)) {
    return [{ action: 'change', module: name, ref: '', detail: 'settings updated' }];
  }
  const keyed = (list) => new Map(list.map((r, i) => [keyOf(r) || `#${i}`, r]));
  const before = keyed(prev);
  const after = keyed(next);
  const out = [];
  for (const [k, r] of after) {
    if (!before.has(k)) {
      out.push({ action: 'create', module: name, ref: labelOf(r), detail: '' });
    } else {
      const old = before.get(k);
      if (!same(old, r)) {
        const f = changedFields(old, r);
        out.push({
          action: 'update', module: name, ref: labelOf(r),
          detail: f.length ? `fields: ${f.slice(0, 6).join(', ')}${f.length > 6 ? '…' : ''}` : '',
        });
      }
    }
  }
  for (const [k, r] of before) {
    if (!after.has(k)) out.push({ action: 'delete', module: name, ref: labelOf(r), detail: '' });
  }
  return out;
}

// Called by usePersistentState whenever a saved collection changes.
export function logChanges(name, prev, next) {
  if (name === COLLECTION) return;
  const entries = diffEntries(name, prev, next);
  if (!entries.length) return;
  const shown = entries.slice(0, MAX_CHANGES_PER_SAVE);
  if (entries.length > MAX_CHANGES_PER_SAVE) {
    shown.push({ action: 'change', module: name, ref: '', detail: `${entries.length - MAX_CHANGES_PER_SAVE} more changes not listed` });
  }
  recordActivities(shown);
}
