// Item code format: CATEGORY + SUBCATEGORY + RUNNING
//   CATEGORY     2 letters/digits          (e.g. EL, 3C)
//   SUBCATEGORY  2 letters/digits          (e.g. CP, 01)
//   RUNNING      2 digits                  (e.g. 01, 02, 99)
// Example: EL CP 01 -> ELCP01

export const RUNNING_MAX_LENGTH = 2;

export const isValidCategoryCode = (v) => /^[A-Za-z0-9]{2}$/.test(v || '');
export const isValidSubCode = (v) => /^[A-Za-z0-9]{2}$/.test(v || '');
export const isValidRunning = (v) => /^\d{2}$/.test(v || '');

// Base part of the code (everything before the running part), upper-cased.
export const itemCodeBase = (categoryCode, subCode) =>
  `${categoryCode || ''}${subCode || ''}`.toUpperCase();

// Next free code for the given category / sub-category.
// Takes the highest all-numeric running value already used under this base, +1,
// padded to 2 digits. Returns null when 99 is reached.
export function suggestItemCode({ categoryCode, subCode, products }) {
  const base = itemCodeBase(categoryCode, subCode);
  let max = 0;
  products.forEach((p) => {
    const code = (p.code || '').toUpperCase();
    if (!code.startsWith(base)) return;
    const run = code.slice(base.length);
    if (/^\d{1,2}$/.test(run)) max = Math.max(max, parseInt(run, 10));
  });
  if (max >= 99) return null;
  return `${base}${String(max + 1).padStart(RUNNING_MAX_LENGTH, '0')}`;
}

// True when code is CATEGORY + SUBCATEGORY + 2 digits.
export function matchesItemCodeFormat(code, { categoryCode, subCode }) {
  const base = itemCodeBase(categoryCode, subCode);
  return new RegExp(`^${base}\\d{${RUNNING_MAX_LENGTH}}$`).test((code || '').toUpperCase());
}
