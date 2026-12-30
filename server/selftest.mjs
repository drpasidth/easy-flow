// Quick self-test for the PostgreSQL API.
// Usage:  SELFTEST_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/easyflow_test node server/selftest.mjs
// It needs its own empty database. It will not run without SELFTEST_DATABASE_URL, so real data is never touched.
// All rows in that database are deleted at the end.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const testUrl = process.env.SELFTEST_DATABASE_URL;
if (!testUrl) {
  console.error('Set SELFTEST_DATABASE_URL to a throwaway PostgreSQL database.');
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const env = { ...process.env, DATABASE_EASYFLOW: testUrl, PORT: '3055' };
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
await sleep(1500);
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
  await sleep(1500);
  check('data survives restart', JSON.stringify((await get('products')).data) === JSON.stringify(products));
} finally {
  server.kill();
  await sleep(300);
  const client = new pg.Client({ connectionString: testUrl });
  await client.connect();
  await client.query('DELETE FROM collections'); // records are removed by cascade
  await client.end();
}
console.log(failures === 0 ? 'ALL PASSED' : `${failures} FAILED`);
process.exit(failures ? 1 : 0);
