import { barcodeEan13, barcodeFactory } from './ean13';

// Barcode types the scanner can read.
export const BARCODE_TYPES = [
  { value: 'auto', label: 'Auto (EAN-13, Factory or Code 128)' },
  { value: 'ean13', label: 'EAN-13' },
  { value: 'factory', label: 'Factory' },
  { value: 'code128', label: 'Code 128' },
];

// Finds the product whose barcode equals the scanned value.
// type: 'ean13' (product EAN-13 only), 'factory' (factory barcode only),
//       'code128' (item code printed as Code 128 only), or 'auto' (any of them).
// Returns the product (its item number is p.code), or null when nothing matches.
export function findProductByBarcode(products, scanned, type = 'auto') {
  const v = String(scanned ?? '').trim();
  if (!v) return null;

  const byCode = () => products.find((p) => String(p.code ?? '') === v) || null;
  // Barcode stored on the product when it was scanned in (Add product).
  const byScanned = () => products.find((p) => p.barcode && String(p.barcode) === v) || null;
  if (type === 'code128') return byCode() || byScanned();

  // EAN-13 / Factory barcodes are 13 digits.
  if (/^\d{13}$/.test(v)) {
    const useEan = type !== 'factory';
    const useFactory = type !== 'ean13';
    const hit = products.find((p) =>
      (useEan && barcodeEan13(p.factoryNo, p.productNo) === v) ||
      (useFactory && barcodeFactory(p.code) === v));
    if (hit) return hit;
  }
  return byScanned() || (type === 'auto' ? byCode() : null);
}
