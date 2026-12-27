// Product units (หน่วยสินค้า) named in Company Settings and used by all transaction forms.
// Saved in companySettings as productUnits: string[].

export const DEFAULT_PRODUCT_UNITS = ['ชิ้น', 'เครื่อง', 'กล่อง', 'แพ็ค', 'โหล', 'ใบ', 'เส้น', 'กิโลกรัม', 'ลิตร', 'เมตร'];

export const MAX_PRODUCT_UNITS = 50;
export const MAX_PRODUCT_UNIT_LENGTH = 30;

// Trims, drops blanks and duplicates (case-insensitive). Empty input falls back to the defaults.
export function normalizeProductUnits(list) {
  if (!Array.isArray(list)) return [...DEFAULT_PRODUCT_UNITS];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const name = String(raw ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out.length ? out : [...DEFAULT_PRODUCT_UNITS];
}

// Options for a unit dropdown: the configured units, plus the current value when it is not in the list
// (e.g. an older document or product that used a unit that has since been removed), so nothing is lost.
export function unitChoices(units, current) {
  const list = normalizeProductUnits(units);
  const cur = String(current ?? '').trim();
  return cur && !list.includes(cur) ? [...list, cur] : list;
}
