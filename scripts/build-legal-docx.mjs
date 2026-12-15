// Builds editable Word files (.docx) from the legal HTML sources in public/legal/.
// Run: node scripts/build-legal-docx.mjs
// No dependencies: a .docx is a zip of XML parts, written here with the "store" method.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs');

const DOCS = [
  { src: 'public/legal/pdpa-notice.html', out: 'PDPA-Notice-v1.0.docx' },
  { src: 'public/legal/service-agreement.html', out: 'Service-Agreement-v1.0.docx' },
];

// ---------- helpers ----------
const xmlEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const decode = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// Inline HTML (<b>, <br>) -> list of { text, bold } or { br: true }
function runs(html, base = {}) {
  const out = [];
  let bold = !!base.bold;
  const re = /<\/?b>|<br\s*\/?>|<[^>]+>|[^<]+/gi;
  let m;
  while ((m = re.exec(html))) {
    const t = m[0];
    if (/^<b>$/i.test(t)) bold = true;
    else if (/^<\/b>$/i.test(t)) bold = !!base.bold;
    else if (/^<br/i.test(t)) out.push({ br: true });
    else if (t.startsWith('<')) continue; // other tags are dropped
    else {
      let text = decode(t).replace(/\s+/g, ' ');
      const prev = out[out.length - 1];
      if (prev && prev.br) text = text.replace(/^ /, '');
      if (text) out.push({ text, bold });
    }
  }
  // trim the ends of the paragraph
  if (out.length && out[0].text) out[0].text = out[0].text.replace(/^ /, '');
  const last = out[out.length - 1];
  if (last && last.text) last.text = last.text.replace(/ $/, '');
  return out;
}

function runXml(items, size) {
  return items.map((it) => {
    if (it.br) return '<w:r><w:br/></w:r>';
    const rpr = `${it.bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`;
    return `<w:r><w:rPr>${rpr}</w:rPr><w:t xml:space="preserve">${xmlEsc(it.text)}</w:t></w:r>`;
  }).join('');
}

function para(items, opts = {}) {
  const size = opts.size || 20;
  const ppr = [
    opts.keepNext ? '<w:keepNext/>' : '',
    `<w:spacing w:before="${opts.before || 0}" w:after="${opts.after ?? 120}"/>`,
    opts.hanging ? '<w:ind w:left="360" w:hanging="360"/>' : '',
    opts.align ? `<w:jc w:val="${opts.align}"/>` : '',
  ].join('');
  return `<w:p><w:pPr>${ppr}</w:pPr>${runXml(items, size)}</w:p>`;
}

function table(body) {
  const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) =>
    [...r[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => ({
      header: c[1].toLowerCase() === 'th',
      items: runs(c[2], { bold: c[1].toLowerCase() === 'th' }),
    })));
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const width = Math.floor(9026 / cols);
  const border = (k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`;
  const tblPr = `<w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>`;
  const grid = `<w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(cols)}</w:tblGrid>`;
  const trs = rows.map((cells) => {
    const tcs = cells.map((c) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${para(c.items, { size: 18, after: 40 })}</w:tc>`).join('');
    return `<w:tr>${tcs}</w:tr>`;
  }).join('');
  return `<w:tbl>${tblPr}${grid}${trs}</w:tbl>${para([], { after: 60 })}`;
}

// Top-level blocks of the article: h4, p, ul, ol, table
function blocks(inner) {
  const out = [];
  const re = /<(h4|p|ul|ol|table)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(inner))) {
    const tag = m[1].toLowerCase();
    const body = m[2];
    if (tag === 'h4') out.push(para(runs(body, { bold: true }), { size: 22, before: 200, after: 80, keepNext: true }));
    else if (tag === 'p') out.push(para(runs(body)));
    else if (tag === 'table') out.push(table(body));
    else {
      let i = 0;
      for (const li of body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        i += 1;
        const marker = tag === 'ul' ? '•' : `${i}.`;
        out.push(para([{ text: `${marker} ` }, ...runs(li[1])], { hanging: true, after: 60 }));
      }
    }
  }
  return out;
}

function documentXml(html, draftLine) {
  const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (!article) throw new Error('no <article> found');
  const parts = [
    para([{ text: draftLine, bold: false }], { size: 16, after: 240 }),
    ...blocks(article[1]),
  ];
  const sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${parts.join('')}${sect}</w:body></w:document>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:eastAsia="Tahoma" w:cs="Leelawadee UI"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="th-TH" w:bidi="th-TH"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`;

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

const DOC_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

// ---------- zip (store method) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let crc = 0xffffffff;
  for (const b of buf) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = Buffer.from(f.data, 'utf8');
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(0, 8); lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, name, data);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, name);
    offset += 30 + name.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ---------- build ----------
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const d of DOCS) {
  const html = fs.readFileSync(path.join(ROOT, d.src), 'utf8');
  const version = (html.match(/data-version="([^"]+)"/) || [])[1] || 'unversioned';
  const draftLine = `DRAFT v${version}: for legal review. Edit the text here; keep placeholders in [square brackets] until filled. Delete this line before publishing.`;
  const bytes = zip([
    { name: '[Content_Types].xml', data: CONTENT_TYPES },
    { name: '_rels/.rels', data: ROOT_RELS },
    { name: 'word/document.xml', data: documentXml(html, draftLine) },
    { name: 'word/styles.xml', data: STYLES },
    { name: 'word/_rels/document.xml.rels', data: DOC_RELS },
  ]);
  const outPath = path.join(OUT_DIR, d.out);
  fs.writeFileSync(outPath, bytes);
  console.log(`wrote ${path.relative(ROOT, outPath)} (${bytes.length} bytes)`);
}
