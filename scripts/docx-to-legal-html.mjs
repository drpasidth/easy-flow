// Converts the edited Word files in docs/ into the HTML the sign-up page loads (public/legal/).
// Run: node scripts/docx-to-legal-html.mjs
// Word files are the master copy: edit the .docx, then run this script to publish.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DOCS = [
  { docx: 'docs/PDPA-Notice-v1.0.docx', html: 'public/legal/pdpa-notice.html', doc: 'pdpa' },
  { docx: 'docs/Service-Agreement-v1.0.docx', html: 'public/legal/service-agreement.html', doc: 'agreement' },
];

// ---------- minimal zip reader (stored and deflated entries) ----------
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(dataStart, dataStart + csize);
    files[name] = method === 0 ? raw.toString('utf8') : zlib.inflateRawSync(raw).toString('utf8');
    p += 46 + nlen + xlen + clen;
  }
  return files;
}

// ---------- WordprocessingML -> blocks ----------
const decodeXml = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function paragraphRuns(pxml) {
  const runs = [];
  for (const r of pxml.matchAll(/<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>/g)) {
    const body = r[1];
    const bold = /<w:rPr>[\s\S]*?<w:b\/>/.test(body);
    if (/<w:br\/>/.test(body)) runs.push({ br: true });
    let t = '';
    for (const tm of body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)) t += tm[1];
    if (t) runs.push({ text: decodeXml(t), bold });
  }
  return runs;
}

function inlineHtml(runs, noBold) {
  let html = '';
  let open = false;
  for (const r of runs) {
    if (r.br) {
      if (open) { html += '</b>'; open = false; }
      html += '<br>';
      continue;
    }
    const want = !noBold && r.bold;
    if (want !== open) { html += want ? '<b>' : '</b>'; open = want; }
    html += esc(r.text);
  }
  if (open) html += '</b>';
  return html.replace(/<br>\s+/g, '<br>').replace(/\s+<\/b>/g, '</b>').replace(/<b>\s+/g, '<b>').replace(/^\s+|\s+$/g, '');
}

// One paragraph -> { kind: 'h4' | 'p' | 'li', marker, html, text } or null if empty
function parsePara(pxml) {
  const runs = paragraphRuns(pxml);
  const text = runs.map((r) => (r.br ? '\n' : r.text || '')).join('').trim();
  if (!text) return null;
  const keepNext = /<w:keepNext\/>/.test(pxml);
  const marker = (text.match(/^(•|\d+\.)\s+/) || [])[1];
  if (marker) {
    // strip the list marker from the first text run
    const first = runs.find((r) => r.text);
    first.text = first.text.replace(/^(•|\d+\.)\s+/, '');
  }
  const kind = keepNext ? 'h4' : marker ? 'li' : 'p';
  return { kind, marker: marker === '•' ? 'ul' : marker ? 'ol' : '', html: inlineHtml(runs, kind === 'h4'), text };
}

function parseBody(xml) {
  const blocks = [];
  const re = /<w:tbl>[\s\S]*?<\/w:tbl>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  for (const m of xml.matchAll(re)) {
    const chunk = m[0];
    if (chunk.startsWith('<w:tbl>')) {
      const rows = [...chunk.matchAll(/<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g)].map((r, i) =>
        [...r[1].matchAll(/<w:tc>([\s\S]*?)<\/w:tc>/g)].map((c) => {
          const cellParas = [...c[1].matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)]
            .map((p) => parsePara(p[0])).filter(Boolean);
          const isHeader = i === 0;
          return cellParas.map((p) => (isHeader ? inlineHtml(paragraphRuns(c[1]), true) : p.html)).join('<br>');
        }));
      if (rows.length) blocks.push({ kind: 'table', rows });
    } else {
      const p = parsePara(chunk);
      // skip the internal "DRAFT v..." instruction line added to the Word files
      if (p && !p.text.startsWith('DRAFT v')) blocks.push(p);
    }
  }
  return blocks;
}

function renderBlocks(blocks) {
  const out = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.kind === 'h4') { out.push(`<h4>${b.html}</h4>`); i++; }
    else if (b.kind === 'p') { out.push(`<p>${b.html}</p>`); i++; }
    else if (b.kind === 'table') {
      const rows = b.rows.map((cells, ri) => `<tr>${cells.map((c) => (ri === 0 ? `<th>${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`);
      out.push(`<table>\n${rows.join('\n')}\n</table>`); i++;
    } else {
      const tag = b.marker; // ul or ol
      const items = [];
      while (i < blocks.length && blocks[i].kind === 'li' && blocks[i].marker === tag) {
        items.push(`<li>${blocks[i].html}</li>`); i++;
      }
      out.push(`<${tag}>\n${items.join('\n')}\n</${tag}>`);
    }
  }
  return out.join('\n');
}

// ---------- build ----------
let problems = 0;
for (const d of DOCS) {
  const xml = readZip(fs.readFileSync(path.join(ROOT, d.docx)))['word/document.xml'];
  if (!xml) throw new Error(`${d.docx}: word/document.xml missing`);
  const blocks = parseBody(xml);
  const htmlPath = path.join(ROOT, d.html);
  const old = fs.readFileSync(htmlPath, 'utf8');
  const head = old.match(/<article\b[^>]*>/)[0];
  const version = (head.match(/data-version="([^"]+)"/) || [])[1] || '1.0';
  // The effective date is taken from the "Effective: ..." line of the Word file, when present.
  const effLine = blocks.map((b) => b.text || '').join('\n').match(/Effective:\s*\[?([^\]\n.]+)\]?/);
  const effective = effLine ? effLine[1].trim() : ((head.match(/data-effective="([^"]*)"/) || [])[1] || '');
  const html = `<article data-doc="${d.doc}" data-version="${version}" data-effective="${effective}">\n${renderBlocks(blocks)}\n</article>\n`;
  fs.writeFileSync(htmlPath, html);
  const left = (html.match(/\[[^\]]*\]/g) || []).length;
  problems += left;
  console.log(`${d.html}: ${blocks.length} blocks, version ${version}, ${left} bracketed placeholder(s) still present`);
}
if (problems) console.log('Note: fill in the [bracketed] placeholders in Word before publishing for real.');
