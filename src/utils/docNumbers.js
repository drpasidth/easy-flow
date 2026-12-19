// Document number prefixes. Each document type has a prefix that is set in Company Settings;
// when none is set, the default below is used (these are the prefixes the app has always used).
export const DOC_PREFIX_TYPES = [
  { key: 'quotation', label: 'Quotation', fallback: 'QT' },
  { key: 'invoice', label: 'Invoice', fallback: 'IV' },
  { key: 'receipt', label: 'Receipt', fallback: 'RC' },
  { key: 'salesOrder', label: 'Sales Order', fallback: 'SO' },
  { key: 'deliveryNote', label: 'Delivery Note', fallback: 'DN' },
  { key: 'creditNote', label: 'Credit Note', fallback: 'CN' },
  { key: 'debitNote', label: 'Debit Note', fallback: 'DB' },
];

// Letters, digits and dashes, up to 10 characters. Stored in upper case.
export const PREFIX_PATTERN = /^[A-Z0-9-]{1,10}$/;

// The prefix to use for a document type: the company's setting, or the default.
export function docPrefix(company, key) {
  const type = DOC_PREFIX_TYPES.find((t) => t.key === key);
  const custom = String(company?.docPrefixes?.[key] || '').trim().toUpperCase();
  return custom || type?.fallback || '';
}

// Starting number for the running number of a document type (first document gets this number).
// Blank or invalid = 1. After that the number auto-increases by 1 for each new document.
export const DOC_START_MAX = 99999999;
export function parseDocStart(value) {
  const n = Number(String(value ?? '').trim());
  return Number.isInteger(n) && n >= 1 && n <= DOC_START_MAX ? n : null;
}
export function docStartNumber(company, key) {
  return parseDocStart(company?.docStartNumbers?.[key]) ?? 1;
}
