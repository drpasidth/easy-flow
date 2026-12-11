import QRCode from 'qrcode';

// Shared by the product page and the label printer so both show the same QR code.
// The QR links to the product page: <base>/?product=<code>.
// On localhost phones cannot reach the app, so the PC's LAN address is used instead.
export async function getQrBaseUrl() {
  const onLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (onLocalhost) {
    try {
      const r = await fetch('/api/lan-address');
      const d = r.ok ? await r.json() : null;
      const ip = d?.addresses?.[0];
      if (ip) return `${window.location.protocol}//${ip}${window.location.port ? `:${window.location.port}` : ''}`;
    } catch {
      // fall through to the origin
    }
  }
  return window.location.origin;
}

export function productQrUrl(code, baseUrl) {
  return `${baseUrl}/?product=${encodeURIComponent(code)}`;
}

// PNG data URL of the product QR. Same options everywhere.
export function productQrDataUrl(code, baseUrl) {
  return QRCode.toDataURL(productQrUrl(code, baseUrl), { width: 240, margin: 1 });
}
