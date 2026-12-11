// GS1 EAN-13 barcode helpers.
// Thailand products use GS1 Thailand EAN-13 barcodes, whose country prefix is 885.

const L_CODE = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_CODE = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R_CODE = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
// Parity pattern of the left 6 digits, selected by the first digit.
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export const THAI_GS1_PREFIX = '885';

export function ean13CheckDigit(digits12) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(digits12[i]) * (i % 2 === 0 ? 1 : 3);
  return String((10 - (sum % 10)) % 10);
}

export const isValidEan13 = (code) =>
  /^\d{13}$/.test(code || '') && ean13CheckDigit(code.slice(0, 12)) === code[12];

// EAN-13 mode: 885 + factory code (4 digits) + product code (5 digits) + CRC check digit.
// Returns null unless both parts are numeric with the exact lengths.
export function barcodeEan13(factoryNo, productNo) {
  const f = String(factoryNo || '').trim();
  const p = String(productNo || '').trim();
  if (!/^\d{4}$/.test(f) || !/^\d{5}$/.test(p)) return null;
  const body = THAI_GS1_PREFIX + f + p;
  return body + ean13CheckDigit(body);
}

// Factory mode: 885 + product code (padded with leading zeros to 9 digits) + CRC check digit.
// Returns null when the product code is not numeric or is longer than 9 digits.
export function barcodeFactory(productCode) {
  const n = String(productCode ?? '').trim();
  if (!/^\d{1,9}$/.test(n)) return null;
  const body = THAI_GS1_PREFIX + n.padStart(9, '0');
  return body + ean13CheckDigit(body);
}

// Returns an SVG string of the EAN-13 barcode with the human-readable digits underneath.
export function ean13Svg(code, { moduleWidth = 2, barHeight = 80 } = {}) {
  const d = code.split('').map(Number);
  let bits = '101';
  const parity = PARITY[d[0]];
  for (let i = 0; i < 6; i++) bits += (parity[i] === 'L' ? L_CODE : G_CODE)[d[i + 1]];
  bits += '01010';
  for (let i = 7; i < 13; i++) bits += R_CODE[d[i]];
  bits += '101';

  const quiet = 11 * moduleWidth;
  const width = bits.length * moduleWidth + quiet * 2;
  const height = barHeight + 26;
  let bars = '';
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') bars += `<rect x="${quiet + i * moduleWidth}" y="4" width="${moduleWidth}" height="${barHeight}"/>`;
  }
  const x = (pos) => quiet + pos * moduleWidth;
  let text = `<text x="${quiet / 2}" y="${barHeight + 22}" font-size="16" font-family="monospace">${d[0]}</text>`;
  for (let i = 0; i < 6; i++) {
    text += `<text x="${x(3 + 7 * i + 3.5)}" y="${barHeight + 22}" font-size="16" font-family="monospace" text-anchor="middle">${d[i + 1]}</text>`;
  }
  for (let i = 0; i < 6; i++) {
    text += `<text x="${x(50 + 7 * i + 3.5)}" y="${barHeight + 22}" font-size="16" font-family="monospace" text-anchor="middle">${d[i + 7]}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${bars}</g>${text}</svg>`;
}
