// Per-document color themes for the Quotation, Invoice, Receipt and Delivery Note forms.
// Colors are stored in company settings as company.formThemes = { quotation, invoice, receipt, delivery_note }.
// A missing entry falls back to the company accent color, then to the default purple.

export const DEFAULT_ACCENT = '#7c3aed';

export const DOC_THEMES = [
  { key: 'quotation', label: 'Quotation (ใบเสนอราคา)' },
  { key: 'invoice', label: 'Invoice (ใบแจ้งหนี้/ใบกำกับภาษี)' },
  { key: 'receipt', label: 'Receipt (ใบเสร็จรับเงิน)' },
  { key: 'delivery_note', label: 'Delivery Note (ใบส่งของ)' },
  { key: 'credit_debit_note', label: 'Credit/Debit Note (ใบลดหนี้/ใบเพิ่มหนี้)' },
  { key: 'purchase_order', label: 'Purchase Order (ใบสั่งซื้อ)' },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

export function getDocThemeColor(company, key) {
  const c = company?.formThemes?.[key];
  if (c && HEX.test(c)) return c;
  const accent = company?.accentColor;
  return accent && HEX.test(accent) ? accent : DEFAULT_ACCENT;
}

// Darkens a #rrggbb color by the given factor (0-1) for hover states.
function darken(hex, factor = 0.85) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Inline style that overrides the app's --accent variables inside a form.
export function themeStyle(color) {
  const c = HEX.test(color) ? color : DEFAULT_ACCENT;
  return { '--accent': c, '--accent-hover': darken(c) };
}
