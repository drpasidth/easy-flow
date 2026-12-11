// Code 128 (subset B) barcode helpers. Encodes any printable ASCII (space .. ~), so letters and digits both work.

// Bar/space widths (in modules) for symbol values 0..106. Each symbol is 6 elements (bar, space, bar, ...),
// the stop symbol (106) is 7 elements. Elements always start with a bar.
const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const STOP = 106;

// Symbol values for the text (start B, data, checksum, stop), or null if a character is not printable ASCII.
export function code128Values(text) {
  const s = String(text ?? '');
  if (!s) return null;
  const codes = [...s].map((c) => c.charCodeAt(0));
  if (!codes.every((c) => c >= 32 && c <= 126)) return null;
  const vals = codes.map((c) => c - 32);
  let sum = START_B;
  vals.forEach((v, i) => { sum += v * (i + 1); });
  return [START_B, ...vals, sum % 103, STOP];
}

// Returns an SVG string of the Code 128 barcode (no human-readable text; the label prints it), or null.
export function code128Svg(text, { moduleWidth = 2, barHeight = 90 } = {}) {
  const vals = code128Values(text);
  if (!vals) return null;
  const widths = vals.map((v) => PATTERNS[v]).join('');
  const quiet = 10 * moduleWidth;
  let x = quiet;
  let bars = '';
  let dark = true;
  for (const ch of widths) {
    const w = Number(ch) * moduleWidth;
    if (dark) bars += `<rect x="${x}" y="0" width="${w}" height="${barHeight}"/>`;
    x += w;
    dark = !dark;
  }
  const width = x + quiet;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${barHeight}" viewBox="0 0 ${width} ${barHeight}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${bars}</g></svg>`;
}

// Exported for tests.
export const CODE128_PATTERNS = PATTERNS;
