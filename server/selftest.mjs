// Quick self-test for the SQLite API. Usage: node server/selftest.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbp = path.join(here, '..', 'data', 'selftest.db');
const env = { ...process.env, EASYFLOW_DB: dbp, PORT: '3055' };
const base = 'http://localhost:3055/api/collections/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const startServer = () => spawn(process.execPath, [path.join(here, 'index.js')], { env, stdio: 'ignore' });
const put = (name, body) => fetch(base + name, {
  method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const get = async (name) => (await fetch(base + name)).json();

let failures = 0;
const check = (label, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failures++; };

let server = startServer();
await sleep(800);
try {
  const products = [{ id: '1', code: 'ELCP001', name: 'Test' }, { id: '2', code: 'ELCP1A', name: 'Two' }];
  check('PUT products ok', (await put('products', products)).status === 200);
  check('PUT journals [] ok', (await put('journals', [])).status === 200);
  check('GET products matches', JSON.stringify((await get('products')).data) === JSON.stringify(products));
  check('GET journals exists with empty list', JSON.stringify(await get('journals')) === '{"exists":true,"data":[]}');
  check('GET never-saved collection not exists', (await get('quotations')).exists === false);
  check('unknown collection rejected', (await fetch(base + 'nope')).status === 404);
  check('non-array rejected', (await put('products', { a: 1 })).status === 400);

  server.kill();
  await sleep(500);
  server = startServer();
  await sleep(800);
  check('data survives restart', JSON.stringify((await get('products')).data) === JSON.stringify(products));
} finally {
  server.kill();
  await sleep(300);
  for (const f of [dbp, `${dbp}-wal`, `${dbp}-shm`]) fs.rmSync(f, { force: true });
}
console.log(failures === 0 ? 'ALL PASSED' : `${failures} FAILED`);
process.exit(failures ? 1 : 0);
