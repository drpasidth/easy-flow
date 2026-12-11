// Converts an amount to Thai words, e.g. 1234.5 -> "หนึ่งพันสองร้อยสามสิบสี่บาทห้าสิบสตางค์".
// Same wording as the biz-flow |bahttext filter.

const DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const POSITIONS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

// Reads an integer below one million.
function readBelowMillion(n) {
  const str = String(n);
  const len = str.length;
  let out = '';
  for (let i = 0; i < len; i += 1) {
    const d = Number(str[i]);
    const pos = len - 1 - i;
    if (d === 0) continue;
    if (pos === 1 && d === 1) out += 'สิบ';
    else if (pos === 1 && d === 2) out += 'ยี่สิบ';
    else if (pos === 0 && d === 1 && len > 1) out += 'เอ็ด';
    else out += DIGITS[d] + POSITIONS[pos];
  }
  return out;
}

function readInt(n) {
  if (n === 0) return 'ศูนย์';
  if (n < 1000000) return readBelowMillion(n);
  const high = Math.floor(n / 1000000);
  const low = n % 1000000;
  return readInt(high) + 'ล้าน' + (low ? readInt(low) : '');
}

export function bahttext(amount) {
  const satang = Math.round(Math.abs(Number(amount) || 0) * 100);
  const baht = Math.floor(satang / 100);
  const stang = satang % 100;
  const bahtPart = readInt(baht) + 'บาท';
  return stang === 0 ? bahtPart + 'ถ้วน' : bahtPart + readInt(stang) + 'สตางค์';
}
