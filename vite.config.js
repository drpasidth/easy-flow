import os from 'node:os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Private LAN IPv4 addresses of this PC (used to build QR links that phones on the same Wi-Fi can open).
// VPN addresses (e.g. Tailscale 100.x) are skipped, and 192.168.x.x is listed first.
function lanRank(ip) {
  if (ip.startsWith('192.168.')) return 0;
  if (ip.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return -1;
}
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal && lanRank(n.address) >= 0) out.push(n.address);
    }
  }
  return out.sort((a, b) => lanRank(a) - lanRank(b));
}

const lanAddressPlugin = {
  name: 'lan-address',
  configureServer(server) {
    server.middlewares.use('/api/lan-address', (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ addresses: lanAddresses() }));
    });
  },
};

export default defineConfig({
  plugins: [react(), lanAddressPlugin],
  build: {
    // Two pages: "/" is the landing page (index.html), "/app.html" is the app (login).
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app.html'),
        signup: resolve(import.meta.dirname, 'signup.html'),
        payment: resolve(import.meta.dirname, 'payment.html'),
      },
    },
  },
  // Hostnames allowed to reach the dev/preview server (Cloudflare tunnel).
  preview: {
    allowedHosts: ['easy.biz-flow.org'],
  },
  server: {
    // Listen on the LAN so a phone can open the QR link (http://<PC-IP>:5173).
    host: true,
    allowedHosts: ['easy.biz-flow.org'],
    proxy: {
      '/api': 'http://localhost:3003',
    },
  },
});
