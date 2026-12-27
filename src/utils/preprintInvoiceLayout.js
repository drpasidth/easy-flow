// Field positions (millimetres, from the top-left corner of an A4 sheet) for the
// pre-printed "ต้นฉบับใบส่งสินค้า / ต้นฉบับใบกำกับภาษี" carbon form (4 self-copies).
//
// These are the built-in defaults, estimated from a photo of the form. Users can override
// any value in Company Settings → Pre-printed Invoice Form Position; only the changed values
// are saved (company.preprintLayout = { "customer.nameX": 34, ... }) and merged over these.
// Each y value is the TOP edge of a text line.

export const PREPRINT_LAYOUT = {
  header: {
    centerX: 105,
    nameTop: 16.5,
    addressTop: 21.5,
    width: 150,
  },
  customer: {
    codeX: 31.5, codeTop: 58.5,
    nameX: 33, nameTop: 63.5, nameWidth: 86,
    addressX: 33, addressTop: 68.5, addressWidth: 86, addressHeight: 13,
  },
  meta: {
    x: 150.5, width: 46,
    dateTop: 57.5,
    invoiceNoTop: 61.5,
    termsTop: 70.5,
    dueDateTop: 82.8,
  },
  items: {
    firstTop: 103.5,
    pitch: 6.8,
    rows: 13,
    code: { x: 28, width: 8 },
    desc: { x: 37.5, width: 62 },
    qty: { rightX: 131, width: 28 },
    price: { rightX: 153, width: 20 },
    discount: { rightX: 169, width: 14 },
    amount: { rightX: 196, width: 24 },
  },
  amountText: { x: 12, top: 209.5, width: 118 },
  totals: {
    rightX: 196, width: 32,
    subtotalTop: 213.5,
    vatTop: 223.6,
    vatRateX: 149, vatRateWidth: 12,
    grandTop: 233.4,
  },
};

// Editable coordinates shown in Company Settings. `key` is the dotted path into PREPRINT_LAYOUT.
// The item row count is fixed by the form and is not editable.
export const PREPRINT_FIELD_GROUPS = [
  {
    title: 'Company header (used when "print company name/address" is ticked)',
    fields: [
      { key: 'header.centerX', label: 'Center X' },
      { key: 'header.nameTop', label: 'Name Y' },
      { key: 'header.addressTop', label: 'Address Y' },
      { key: 'header.width', label: 'Width' },
    ],
  },
  {
    title: 'Customer',
    fields: [
      { key: 'customer.codeX', label: 'Code X' },
      { key: 'customer.codeTop', label: 'Code Y' },
      { key: 'customer.nameX', label: 'Name X' },
      { key: 'customer.nameTop', label: 'Name Y' },
      { key: 'customer.nameWidth', label: 'Name width' },
      { key: 'customer.addressX', label: 'Address X' },
      { key: 'customer.addressTop', label: 'Address Y' },
      { key: 'customer.addressWidth', label: 'Address width' },
      { key: 'customer.addressHeight', label: 'Address height' },
    ],
  },
  {
    title: 'Document (date / number / terms / due date)',
    fields: [
      { key: 'meta.x', label: 'X' },
      { key: 'meta.width', label: 'Width' },
      { key: 'meta.dateTop', label: 'Date Y' },
      { key: 'meta.invoiceNoTop', label: 'Number Y' },
      { key: 'meta.termsTop', label: 'Terms Y' },
      { key: 'meta.dueDateTop', label: 'Due date Y' },
    ],
  },
  {
    title: 'Item rows',
    fields: [
      { key: 'items.firstTop', label: 'First row Y' },
      { key: 'items.pitch', label: 'Row spacing' },
      { key: 'items.code.x', label: 'Code X' },
      { key: 'items.code.width', label: 'Code width' },
      { key: 'items.desc.x', label: 'Description X' },
      { key: 'items.desc.width', label: 'Description width' },
      { key: 'items.qty.rightX', label: 'Qty right edge' },
      { key: 'items.qty.width', label: 'Qty width' },
      { key: 'items.price.rightX', label: 'Price right edge' },
      { key: 'items.price.width', label: 'Price width' },
      { key: 'items.discount.rightX', label: 'Discount right edge' },
      { key: 'items.discount.width', label: 'Discount width' },
      { key: 'items.amount.rightX', label: 'Amount right edge' },
      { key: 'items.amount.width', label: 'Amount width' },
    ],
  },
  {
    title: 'Amount in words & totals',
    fields: [
      { key: 'amountText.x', label: 'Words X' },
      { key: 'amountText.top', label: 'Words Y' },
      { key: 'amountText.width', label: 'Words width' },
      { key: 'totals.rightX', label: 'Totals right edge' },
      { key: 'totals.width', label: 'Totals width' },
      { key: 'totals.subtotalTop', label: 'Subtotal Y' },
      { key: 'totals.vatTop', label: 'VAT Y' },
      { key: 'totals.vatRateX', label: 'VAT rate X' },
      { key: 'totals.vatRateWidth', label: 'VAT rate width' },
      { key: 'totals.grandTop', label: 'Grand total Y' },
    ],
  },
];

export const PREPRINT_FIELDS = PREPRINT_FIELD_GROUPS.flatMap((g) => g.fields);

export function getLayoutValue(layout, path) {
  return path.split('.').reduce((obj, k) => (obj == null ? undefined : obj[k]), layout);
}

function setLayoutValue(layout, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((obj, k) => obj[k], layout);
  target[last] = value;
}

// Default layout with the saved overrides applied. Invalid or missing overrides are ignored.
export function resolvePreprintLayout(overrides) {
  const layout = JSON.parse(JSON.stringify(PREPRINT_LAYOUT));
  if (!overrides || typeof overrides !== 'object') return layout;
  for (const { key } of PREPRINT_FIELDS) {
    const raw = overrides[key];
    if (raw === undefined || raw === null || raw === '') continue;
    const n = Number(raw);
    if (Number.isFinite(n)) setLayoutValue(layout, key, n);
  }
  return layout;
}
