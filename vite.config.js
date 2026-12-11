import os from 'node:os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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
  server: {
    // Listen on the LAN so a phone can open the QR link (http://<PC-IP>:5173).
    host: true,
    proxy: {
      '/api': 'http://localhost:3003',
    },
  },
});
