import http from 'node:http';
import { COLLECTIONS, DB_PATH, loadCollection, saveCollection } from './db.js';
import { sendEmail, readStoredPdf } from './mailer.js';

const PORT = Number(process.env.PORT || 3003);
const MAX_BODY = 20 * 1024 * 1024; // 20 MB

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const match = url.pathname.match(/^\/api\/collections\/([A-Za-z]+)$/);

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, db: DB_PATH });
    }

    const docMatch = url.pathname.match(/^\/api\/documents\/([^/]+)$/);
    if (docMatch && req.method === 'GET') {
      const pdf = readStoredPdf(decodeURIComponent(docMatch[1]));
      if (!pdf) return send(res, 404, { error: 'Document not found' });
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${docMatch[1]}"` });
      return res.end(pdf);
    }

    if (url.pathname === '/api/email/send' && req.method === 'POST') {
      const payload = JSON.parse((await readBody(req)) || '{}');
      return send(res, 200, { ok: true, ...(await sendEmail(payload)) });
    }

    if (!match) return send(res, 404, { error: 'Not found' });

    const name = match[1];
    if (!COLLECTIONS.includes(name)) return send(res, 404, { error: `Unknown collection: ${name}` });

    // Scalar settings (e.g. a boolean toggle) are stored as a one-item collection.
    const SCALAR_COLLECTIONS = ['virtualJournalEnabled'];
    const isScalar = SCALAR_COLLECTIONS.includes(name);

    if (req.method === 'GET') {
      const result = loadCollection(name);
      if (isScalar && result.exists) {
        if (result.data.length === 0) return send(res, 200, { exists: false, data: null });
        return send(res, 200, { exists: true, data: result.data[0] });
      }
      return send(res, 200, result);
    }

    if (req.method === 'PUT') {
      const text = await readBody(req);
      if (isScalar) {
        const value = JSON.parse(text || 'null');
        return send(res, 200, saveCollection(name, [value]));
      }
      const items = JSON.parse(text || '[]');
      if (!Array.isArray(items)) return send(res, 400, { error: 'Body must be a JSON array' });
      return send(res, 200, saveCollection(name, items));
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error(err);
    send(res, err.status || 500, { error: err.message });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Another EasyFlow API server may be running.`);
    console.error('Stop it, or start this one on another port, e.g. set PORT=3003 (and update the proxy in vite.config.js).');
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`EasyFlow API listening on http://localhost:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
});
