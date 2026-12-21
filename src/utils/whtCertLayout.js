// Coordinates for the 50 ทวิ withholding-tax certificate printed on /docs/approve_wh3.pdf
// (background image: public/wht/wht-form-blank.png, rendered from that PDF at 200 dpi).
// Values are PDF points (A4 = 595.32 x 841.92, origin bottom-left), same as biz-flow's WHT_CERTIFICATE_LAYOUT.
// Verified against the template: tax-id boxes, checkboxes and income rows line up with the printed form.

export const WHT_PAGE_W = 595.32;
export const WHT_PAGE_H = 841.92;

export const WHT_LAYOUT = {
  certificate_no: { x: 520, y: 768 },
  payer_name: { x: 95, y: 733 },
  payer_address: { x: 95, y: 708 },
  payer_tax_id_y: 748.5,
  payer_tax_id_xs: [380.92, 398.0, 409.85, 421.63, 433.56, 453.3, 465.15, 476.98, 488.86, 500.62, 518.45, 530.14, 550.07],
  payee_name: { x: 95, y: 658 },
  payee_address: { x: 95, y: 633 },
  payee_tax_id_y: 680.5,
  payee_tax_id_xs: [380.92, 398.0, 409.85, 421.63, 433.56, 453.3, 465.15, 476.98, 488.86, 500.62, 518.45, 530.14, 550.07],
  form_marks: { pnd3: { x: 478, y: 606 }, pnd53: { x: 402, y: 587 } },
  // Income rows 1–6 of the form (ข้อ 1–6). Easy-flow codes 7 and 8 print on row 6 (อื่นๆ).
  income_rows: { '1': 536, '2': 522, '3': 507, '4': 485, '5': 248, '6': 207 },
  other_description: { x: 118, y: 207 },
  date_x: 335,
  gross_int_x: 472,
  gross_sat_x: 478,
  tax_int_x: 543,
  tax_sat_x: 549,
  totals_y: 183,
  amount_words: { x: 195, y: 160 },
  condition_marks: { '1': { x: 93, y: 124 }, '2': { x: 184, y: 124 }, '3': { x: 292, y: 124 } },
  issue_date: { day: { x: 350, y: 76 }, month: { x: 380, y: 76 }, year: { x: 425, y: 76 } },
};

// Easy-flow income code -> row on the form
export function whtRowOf(code) {
  const c = String(code);
  if (['1', '2', '3', '4', '5', '6'].includes(c)) return c;
  return '6'; // 7, 8 and anything else print on row 6 (อื่นๆ)
}
