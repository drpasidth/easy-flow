import React, { useEffect, useState } from 'react';
import { productQrDataUrl } from '../utils/productQr';
import { ArrowLeft, Edit, Save, Download, Trash2, Plus } from 'lucide-react';
import { locationOnHand, unassignedQty } from '../utils/stockLocations';
import { barcodeEan13, barcodeFactory, ean13Svg } from '../utils/ean13';
import { matchesItemCodeFormat } from '../utils/itemCode';
import Pagination, { usePagination } from './Pagination';

const num = (v) => Number(v) || 0;
const todayStr = () => new Date().toISOString().slice(0, 10);
const money = (n) => num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const blankForm = (p) => ({
  code: p.code || '',
  name: p.name || '',
  categoryCode: p.categoryCode || '',
  subCode: p.subCode || '',
  unit: p.unit || '',
  price: p.price ?? 0,
  cost: p.cost ?? 0,
  reorderLevel: p.reorderLevel ?? 0,
  description: p.description || '',
  packing: {
    packUnit: p.packing?.packUnit || '',
    qtyPerPack: p.packing?.qtyPerPack ?? 1,
    packsPerCarton: p.packing?.packsPerCarton ?? 1,
    weightKg: p.packing?.weightKg ?? 0,
    dimensions: p.packing?.dimensions || '',
  },
  images: Array.isArray(p.images) ? p.images.slice(0, MAX_IMAGES) : [],
});

// A line matches a product by id, or by name for older records that have no productId.
const matchesProduct = (it, p) =>
  (it.productId !== undefined && it.productId !== '' && String(it.productId) === String(p.id))
  || (!it.productId && it.productName === p.name);

// Defined at module level so inputs keep focus while typing.
function Field({ label, children, span }) {
  return (
    <div style={span ? { gridColumn: `span ${span}` } : undefined}>
      <label>{label}</label>
      {children}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #eee' }}>
      <span className="text-muted">{label}</span>
      <span>{value === undefined || value === '' ? '—' : value}</span>
    </div>
  );
}

// Up to 3 photos per product, stored in the product record as data URLs.
const MAX_IMAGES = 3;

// Reads an image file and returns a resized JPEG data URL (keeps the saved data small).
function fileToDataUrl(file, maxSize = 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพ'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const barcodeSrc = (code) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ean13Svg(code))}`;

// Barcode section: choose EAN-13 or Factory Mode, enter the EAN-13 codes, and see the barcode.
function BarcodeCard({ product, products, onSave }) {
  const mode = product.barcodeMode === 'ean13' ? 'ean13' : 'factory';
  const [draft, setDraft] = useState({ factoryNo: product.factoryNo || '', productNo: product.productNo || '' });
  const [msg, setMsg] = useState('');

  const barcode = mode === 'ean13'
    ? barcodeEan13(product.factoryNo, product.productNo)
    : barcodeFactory(product.code);

  const chooseMode = (m) => {
    setMsg('');
    if (m === mode) return;
    if (m === 'ean13' && (!product.factoryNo || !product.productNo)) {
      // Nothing entered yet: switch mode and let the user type the codes.
      setDraft({ factoryNo: product.factoryNo || '', productNo: product.productNo || '' });
    }
    onSave({ ...product, barcodeMode: m });
  };

  const saveEan13 = () => {
    const factoryNo = draft.factoryNo.trim();
    const productNo = draft.productNo.trim();
    if (!/^\d{4}$/.test(factoryNo)) return setMsg('รหัสโรงงาน (Factory code) ต้องเป็นตัวเลข 4 หลัก');
    if (!/^\d{5}$/.test(productNo)) return setMsg('รหัสสินค้า (Product code) ต้องเป็นตัวเลข 5 หลัก');
    if (products.some((p) => String(p.id) !== String(product.id) && p.barcodeMode === 'ean13' && p.factoryNo === factoryNo && p.productNo === productNo)) {
      return setMsg('รหัสโรงงานและรหัสสินค้านี้ถูกใช้กับสินค้าอื่นแล้ว');
    }
    setMsg('');
    onSave({ ...product, barcodeMode: 'ean13', factoryNo, productNo });
  };

  const btn = (m, label) => (
    <button className={`btn btn-sm ${mode === m ? 'btn-primary' : 'btn-outline'}`} onClick={() => chooseMode(m)}>{label}</button>
  );

  return (
    <div className="card" style={{ textAlign: 'center' }}>
      <div className="card-header"><span className="card-title">Barcode</span></div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 10 }}>
        {btn('ean13', 'EAN-13')}
        {btn('factory', 'Factory Mode')}
      </div>

      {mode === 'ean13' ? (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 8 }}>
          <Field label="Factory code (4 หลัก)">
            <input style={{ width: 120 }} value={draft.factoryNo} maxLength={4} inputMode="numeric"
              onChange={(e) => setDraft({ ...draft, factoryNo: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label="Product code (5 หลัก)">
            <input style={{ width: 120 }} value={draft.productNo} maxLength={5} inputMode="numeric"
              onChange={(e) => setDraft({ ...draft, productNo: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <button className="btn btn-success btn-sm" onClick={saveEan13}><Save size={14} /> Save</button>
        </div>
      ) : (
        <div className="text-muted" style={{ fontSize: '0.85em', marginBottom: 8 }}>
          บาร์โค้ด = 885 + รหัสสินค้า (ตัวเลข เติม 0 ข้างหน้าให้ครบ 9 หลัก) + CRC
        </div>
      )}
      {msg && <div style={{ color: '#dc2626', fontSize: '0.85em', marginBottom: 6 }}>{msg}</div>}

      {barcode ? (
        <>
          <img src={barcodeSrc(barcode)} alt={`Barcode ${barcode}`} style={{ maxWidth: '100%' }} />
          <div className="text-muted" style={{ fontSize: '0.8em', margin: '6px 0' }}>
            {mode === 'ean13'
              ? `885 · ${product.factoryNo} · ${product.productNo} · CRC ${barcode[12]}`
              : `885 · ${barcode.slice(3, 12)} · CRC ${barcode[12]}`}
          </div>
          <a className="btn btn-outline btn-sm" href={barcodeSrc(barcode)} download={`${product.code}-barcode.svg`}>
            <Download size={16} /> Download SVG
          </a>
        </>
      ) : (
        <>
          <div style={{ color: '#b45309', fontSize: '0.85em', marginBottom: 8 }}>
            {mode === 'ean13'
              ? 'ยังไม่ได้กรอกรหัสโรงงาน (4 หลัก) หรือรหัสสินค้า (5 หลัก) จึงสร้างบาร์โค้ดไม่ได้'
              : `รหัสสินค้า “${product.code}” ต้องเป็นตัวเลขไม่เกิน 9 หลัก จึงสร้างบาร์โค้ด Factory ไม่ได้`}
          </div>
        </>
      )}
    </div>
  );
}

// Dropdown value for the Unassigned bucket (stored internally as '').
const UNASSIGNED_KEY = '__unassigned__';
const decodeLoc = (v) => (v === UNASSIGNED_KEY ? '' : v);

export default function ProductDetail({ product, products = [], categories, subCategories, salesOrders, quotations, deliveryNotes, stockMovements, stockLocations = [], onSave, onMoveStock, onSaveLocation, onDeleteLocation, onBack }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => blankForm(product));
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const [mv, setMv] = useState({ type: 'receive', location: '', toLocation: '', qty: 1, ref: '', note: '' });
  const [mvError, setMvError] = useState('');
  const [newLoc, setNewLoc] = useState({ code: '', name: '' });
  const [locError, setLocError] = useState('');

  const handleMove = () => {
    if (!mv.location) return setMvError(mv.type === 'transfer' ? 'กรุณาเลือกที่เก็บต้นทาง' : 'กรุณาเลือกที่เก็บ');
    if (mv.type === 'transfer' && !mv.toLocation) return setMvError('กรุณาเลือกที่เก็บปลายทาง');
    const err = onMoveStock(mv.type, { date: todayStr(), productId: product.id, qty: mv.qty, location: decodeLoc(mv.location), toLocation: decodeLoc(mv.toLocation), ref: mv.ref.trim(), note: mv.note.trim() });
    if (err) return setMvError(err);
    setMv({ ...mv, qty: 1, ref: '', note: '' });
    setMvError('');
  };

  const handleAddLocation = () => {
    const code = newLoc.code.trim().toUpperCase();
    if (!code) return setLocError('กรุณาระบุรหัสที่เก็บ');
    if (stockLocations.some((l) => l.code === code)) return setLocError('รหัสนี้มีอยู่แล้ว');
    onSaveLocation({ code, name: newLoc.name.trim() || code });
    setNewLoc({ code: '', name: '' });
    setLocError('');
  };

  const catName = categories.find((c) => c.code === product.categoryCode)?.name || '';
  const subName = subCategories.find((s) => s.code === product.subCode)?.name || '';
  const packing = product.packing || {};
  const onHand = num(product.onHand);
  const cost = num(product.cost);
  const price = num(product.price);
  const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
  const reorder = num(product.reorderLevel);

  // Transaction history: sales orders, quotations, delivery notes and stock movements for this product.
  const history = [];
  (quotations || []).forEach((q) => (q.items || []).forEach((it) => {
    if (!matchesProduct(it, product)) return;
    history.push({ key: `qt-${q.id}-${history.length}`, date: q.qtdate, type: 'Quotation', ref: q.no, party: q.customerName, qty: num(it.qty), unitPrice: num(it.unitPrice), status: q.status, stock: '' });
  }));
  (salesOrders || []).forEach((so) => (so.items || []).forEach((it) => {
    if (!matchesProduct(it, product)) return;
    history.push({ key: `so-${so.id}-${history.length}`, date: so.sodate, type: 'Sales Order', ref: so.no, party: so.customerName, qty: num(it.qty), unitPrice: num(it.unitPrice), status: so.status, stock: '' });
  }));
  (deliveryNotes || []).forEach((dn) => (dn.items || []).forEach((it) => {
    if (!matchesProduct(it, product)) return;
    history.push({ key: `dn-${dn.id}-${history.length}`, date: dn.dndate, type: 'Delivery Note', ref: dn.no, party: dn.customerName, qty: num(it.qty), unitPrice: null, status: dn.status, stock: dn.status === 'issued' ? 'Issued' : '' });
  }));
  (stockMovements || []).forEach((m) => {
    if (String(m.productId) !== String(product.id)) return;
    history.push({ key: `mv-${m.id}`, date: m.date, type: m.type === 'transfer' ? 'Relocate' : m.type === 'issue' ? 'Stock Issue' : 'Stock Receive', ref: m.ref || '-', party: [m.type === 'transfer' ? `${m.location || 'Unassigned'} → ${m.toLocation || 'Unassigned'}` : (m.location ? `@${m.location}` : ''), m.note].filter(Boolean).join(' · '), qty: m.type === 'issue' ? -num(m.qty) : num(m.qty), unitPrice: null, status: '', stock: m.type === 'issue' ? 'Out' : 'In' });
  });
  history.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const pgLoc = usePagination(stockLocations);
  const pgHist = usePagination(history);

  // The QR links to this product's page (details, locations, history and photos).
  // Scanning it with a phone camera opens the page in the browser.
  // When the app is opened on localhost, phones cannot reach it, so use this PC's LAN address instead.
  const onLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const [lanBase, setLanBase] = useState('');
  useEffect(() => {
    if (!onLocalhost) return;
    fetch('/api/lan-address')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const ip = d?.addresses?.[0];
        if (ip) setLanBase(`${window.location.protocol}//${ip}${window.location.port ? `:${window.location.port}` : ''}`);
      })
      .catch(() => {});
  }, [onLocalhost]);
  const baseUrl = onLocalhost && lanBase ? lanBase : window.location.origin;
  const qrUrl = `${baseUrl}/?product=${encodeURIComponent(product.code)}`;

  useEffect(() => {
    let alive = true;
    productQrDataUrl(product.code, baseUrl)
      .then((url) => { if (alive) setQr(url); })
      .catch(() => { if (alive) setQr(''); });
    return () => { alive = false; };
  }, [qrUrl]);

  const startEdit = () => { setForm(blankForm(product)); setError(''); setEditing(true); };

  const handleSave = () => {
    const code = form.code.trim().toUpperCase();
    if (!code) return setError('กรุณาระบุรหัสสินค้า');
    if (!form.name.trim()) return setError('กรุณาระบุชื่อสินค้า');
    if (!form.categoryCode || !form.subCode) return setError('กรุณาเลือกหมวดหมู่และหมวดย่อย');
    if (code !== product.code && !matchesItemCodeFormat(code, { categoryCode: form.categoryCode, subCode: form.subCode })) {
      return setError(`รหัสต้องเป็นรูปแบบ ${form.categoryCode}${form.subCode} + เลขท้าย 2 หลัก เช่น ${form.categoryCode}${form.subCode}01`);
    }
    if (products.some((p) => String(p.id) !== String(product.id) && String(p.code).toUpperCase() === code)) return setError('รหัสสินค้านี้มีอยู่แล้ว');
    if (num(form.price) < 0 || num(form.cost) < 0) return setError('ราคาต้องไม่ติดลบ');
    onSave({
      ...product,
      code,
      name: form.name.trim(),
      categoryCode: form.categoryCode,
      subCode: form.subCode,
      unit: form.unit.trim(),
      price: num(form.price),
      cost: num(form.cost),
      reorderLevel: num(form.reorderLevel),
      description: form.description,
      packing: {
        packUnit: form.packing.packUnit.trim(),
        qtyPerPack: num(form.packing.qtyPerPack),
        packsPerCarton: num(form.packing.packsPerCarton),
        weightKg: num(form.packing.weightKg),
        dimensions: form.packing.dimensions.trim(),
      },
      images: form.images.slice(0, MAX_IMAGES),
    });
    setEditing(false);
  };

  // Barcode modes:
  //  EAN-13:  885 + factory code (4 digits) + product code (5 digits) + CRC, entered per product.
  //  Factory: 885 + product item number (9 digits) + CRC.
  const barcode = product.barcodeMode === 'ean13'
    ? barcodeEan13(product.factoryNo, product.productNo)
    : barcodeFactory(product.code);

  const setPacking = (field, value) => setForm({ ...form, packing: { ...form.packing, [field]: value } });

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">{product.name} <span className="text-muted" style={{ fontSize: '0.7em' }}>{product.code}</span></div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={18} /> Back to Products</button>
          {!editing && <button className="btn btn-primary" onClick={startEdit}><Edit size={18} /> Edit</button>}
        </div>
      </div>

      {editing && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><span className="card-title">Edit product</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <Field label="Item code *" span={2}>
              <input value={form.code} style={{ textTransform: 'uppercase' }} onChange={(e) => setForm({ ...form, code: e.target.value })} />
              <div className="text-muted" style={{ fontSize: '0.8em', marginTop: 2 }}>
                รูปแบบ: หมวด (2) + หมวดย่อย (2) + เลขท้าย 2 หลัก เช่น {form.categoryCode}{form.subCode}01
              </div>
            </Field>
            <Field label="Name *" span={2}>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Category *">
              <select value={form.categoryCode} onChange={(e) => setForm({ ...form, categoryCode: e.target.value })}>
                <option value="">-- เลือกหมวดหมู่ --</option>
                {categories.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
              </select>
            </Field>
            <Field label="Sub-category *">
              <select value={form.subCode} onChange={(e) => setForm({ ...form, subCode: e.target.value })}>
                <option value="">-- เลือกหมวดย่อย --</option>
                {subCategories.map((s) => <option key={s.code} value={s.code}>{s.code} - {s.name}</option>)}
              </select>
            </Field>
            <Field label="Unit">
              <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </Field>
            <Field label="Sales price (บาท)">
              <input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label="Cost (บาท)">
              <input type="number" step="0.01" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </Field>
            <Field label="Reorder level (qty)">
              <input type="number" min="0" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
            </Field>
            <Field label="Description" span={3}>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ width: '100%' }} />
            </Field>
            <Field label={`Photos (สูงสุด ${MAX_IMAGES} รูป)`} span={3}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {form.images.map((src, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={src} alt={`photo ${i + 1}`} style={{ width: 110, height: 110, objectFit: 'cover', borderRadius: 6, border: '1px solid #ddd' }} />
                    <button type="button" className="btn btn-outline btn-sm" title="ลบรูปนี้" style={{ position: 'absolute', top: 4, right: 4 }}
                      onClick={() => setForm({ ...form, images: form.images.filter((_, j) => j !== i) })}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                {form.images.length < MAX_IMAGES && (
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      const room = MAX_IMAGES - form.images.length;
                      try {
                        const added = await Promise.all(files.slice(0, room).map((f) => fileToDataUrl(f)));
                        setForm((f) => ({ ...f, images: [...f.images, ...added].slice(0, MAX_IMAGES) }));
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  />
                )}
              </div>
            </Field>
            <Field label="Pack unit (e.g. Box, Carton)">
              <input value={form.packing.packUnit} onChange={(e) => setPacking('packUnit', e.target.value)} />
            </Field>
            <Field label="Qty per pack">
              <input type="number" min="0" step="0.01" value={form.packing.qtyPerPack} onChange={(e) => setPacking('qtyPerPack', e.target.value)} />
            </Field>
            <Field label="Packs per carton">
              <input type="number" min="0" step="1" value={form.packing.packsPerCarton} onChange={(e) => setPacking('packsPerCarton', e.target.value)} />
            </Field>
            <Field label="Weight per unit (kg)">
              <input type="number" min="0" step="0.001" value={form.packing.weightKg} onChange={(e) => setPacking('weightKg', e.target.value)} />
            </Field>
            <Field label="Dimensions (L×W×H cm)">
              <input value={form.packing.dimensions} onChange={(e) => setPacking('dimensions', e.target.value)} />
            </Field>
          </div>
          {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="btn btn-success" onClick={handleSave}><Save size={18} /> Save</button>
            <button className="btn btn-outline" onClick={() => setEditing(false)}>Cancel</button>
          </div>
          <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 6 }}>
            On-hand stock is changed in Stock Issue/Receive.
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 260px', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <div className="card">
            <div className="card-header"><span className="card-title">Details</span></div>
            <Row label="Item code" value={product.code} />
            <Row label="Barcode (EAN-13)" value={barcode || 'ไม่ตรงมาตรฐาน'} />
            <Row label="Name" value={product.name} />
            <Row label="Category" value={product.categoryCode ? `${catName} / ${subName}` : 'ยังไม่กำหนด'} />
            <Row label="Unit" value={product.unit} />
            <Row label="On hand" value={<>{onHand} {onHand <= 0 && <span className="badge badge-cancelled">หมด</span>} {onHand > 0 && reorder > 0 && onHand <= reorder && <span className="badge badge-draft">ต่ำกว่าจุดสั่งซื้อ</span>}</>} />
            <Row label="Reorder level" value={reorder || '—'} />
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Photos</span></div>
            {(product.images || []).length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
                {product.images.slice(0, MAX_IMAGES).map((src, i) => (
                  <a key={i} href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt={`${product.name} ${i + 1}`} style={{ width: '100%', borderRadius: 6, display: 'block' }} />
                  </a>
                ))}
              </div>
            ) : <div className="text-muted">ไม่มีรูปภาพ</div>}
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Pricing</span></div>
            <Row label="Sales price" value={`${money(price)} บาท`} />
            <Row label="Price incl. 7% VAT" value={`${money(price * 1.07)} บาท`} />
            <Row label="Cost" value={`${money(cost)} บาท`} />
            <Row label="Gross margin" value={price > 0 ? `${margin.toFixed(1)} %` : '—'} />
            <Row label="Stock value (at cost)" value={`${money(onHand * cost)} บาท`} />
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Packing</span></div>
            <Row label="Pack unit" value={packing.packUnit} />
            <Row label="Qty per pack" value={packing.qtyPerPack ? `${packing.qtyPerPack} ${product.unit || ''}` : ''} />
            <Row label="Packs per carton" value={packing.packsPerCarton} />
            <Row label="Qty per carton" value={packing.qtyPerPack && packing.packsPerCarton ? `${num(packing.qtyPerPack) * num(packing.packsPerCarton)} ${product.unit || ''}` : ''} />
            <Row label="Weight per unit" value={packing.weightKg ? `${packing.weightKg} kg` : ''} />
            <Row label="Dimensions (cm)" value={packing.dimensions} />
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">Description</span></div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{product.description || <span className="text-muted">ไม่มีรายละเอียด</span>}</div>
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div className="card-header"><span className="card-title">QR code</span></div>
          {qr ? <img src={qr} alt={`QR ${product.code}`} width={220} height={220} style={{ maxWidth: '100%' }} /> : <div className="text-muted">กำลังสร้าง QR…</div>}
          <div className="text-muted" style={{ fontSize: '0.85em', margin: '8px 0' }}>{product.code}</div>
          <div className="text-muted" style={{ fontSize: '0.75em', wordBreak: 'break-all', marginBottom: 8 }}>{qrUrl}</div>
          {onLocalhost && !lanBase && (
            <div style={{ fontSize: '0.8em', color: '#b45309', marginBottom: 8 }}>
              ไม่พบ IP ของเครื่อง — QR นี้จะเปิดได้เฉพาะในเครื่องนี้ (ตรวจว่า dev server ถูก restart แล้ว)
            </div>
          )}
          {qr && (
            <a className="btn btn-outline btn-sm" href={qr} download={`${product.code}-qr.png`}>
              <Download size={16} /> Download PNG
            </a>
          )}
        </div>

        <BarcodeCard key={product.id} product={product} products={products} onSave={onSave} />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="card-title" style={{ flex: 1 }}>Stock by location</span>
          <button className={`btn btn-sm ${mv.type === 'receive' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMv({ ...mv, type: 'receive', toLocation: '' })}>Receive</button>
          <button className={`btn btn-sm ${mv.type === 'issue' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMv({ ...mv, type: 'issue', toLocation: '' })}>Issue</button>
          <button className={`btn btn-sm ${mv.type === 'transfer' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMv({ ...mv, type: 'transfer' })}>Relocate</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Location</th>
                <th>Name</th>
                <th className="text-end">Qty</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pgLoc.pageItems.map((l) => {
                const qty = locationOnHand(product, l.code);
                return (
                  <tr key={l.code}>
                    <td>{l.code}</td>
                    <td>{l.name}</td>
                    <td className="text-end">{qty}</td>
                    <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                      {qty > 0 && (
                        <button className="btn btn-outline btn-sm" title="ย้ายสต็อกจากที่เก็บนี้" onClick={() => setMv({ ...mv, type: 'transfer', location: l.code, toLocation: '' })}>Relocate</button>
                      )}
                      {qty === 0 && (
                        <button className="btn btn-outline btn-sm" title="ลบที่เก็บ" onClick={() => onDeleteLocation(l.code)}><Trash2 size={14} /></button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {unassignedQty(product) > 0 && (
                <tr>
                  <td className="text-muted">—</td>
                  <td className="text-muted">Unassigned</td>
                  <td className="text-end">{unassignedQty(product)}</td>
                  <td />
                </tr>
              )}
              <tr>
                <td colSpan={2}><strong>Total on hand</strong></td>
                <td className="text-end"><strong>{onHand}</strong> {product.unit || ''}</td>
                <td />
              </tr>
            </tbody>
          </table>
          <Pagination pg={pgLoc} />

          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <div>
                <label>Action</label>
                <select value={mv.type} onChange={(e) => setMv({ ...mv, type: e.target.value })}>
                  <option value="receive">Receive</option>
                  <option value="issue">Issue</option>
                  <option value="transfer">Relocate</option>
                </select>
              </div>
              <div>
                <label>{mv.type === 'transfer' ? 'From location *' : 'Location *'}</label>
                <select value={mv.location} onChange={(e) => setMv({ ...mv, location: e.target.value })}>
                  <option value="">-- เลือก --</option>
                  <option value={UNASSIGNED_KEY}>Unassigned ({unassignedQty(product)})</option>
                  {stockLocations.map((l) => <option key={l.code} value={l.code}>{l.code}</option>)}
                </select>
              </div>
              {mv.type === 'transfer' && (
                <div>
                  <label>To location *</label>
                  <select value={mv.toLocation} onChange={(e) => setMv({ ...mv, toLocation: e.target.value })}>
                    <option value="">-- เลือก --</option>
                    {decodeLoc(mv.location) !== '' && <option value={UNASSIGNED_KEY}>Unassigned</option>}
                    {stockLocations.filter((l) => l.code !== decodeLoc(mv.location)).map((l) => <option key={l.code} value={l.code}>{l.code}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label>Quantity *</label>
                <input type="number" min="0" step="0.01" value={mv.qty} onChange={(e) => setMv({ ...mv, qty: e.target.value })} />
              </div>
              <div>
                <label>Reference</label>
                <input value={mv.ref} onChange={(e) => setMv({ ...mv, ref: e.target.value })} />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label>Note</label>
                <input value={mv.note} onChange={(e) => setMv({ ...mv, note: e.target.value })} />
              </div>
            </div>
            {mv.location && <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>Currently at {decodeLoc(mv.location) || 'Unassigned'}: {locationOnHand(product, decodeLoc(mv.location))}</div>}
            {mvError && <div style={{ color: '#dc2626', marginTop: 6 }}>{mvError}</div>}
            <button className="btn btn-primary btn-sm" style={{ marginTop: 8 }} onClick={handleMove}>
              {mv.type === 'receive' ? 'Receive stock' : mv.type === 'issue' ? 'Issue stock' : 'Relocate stock'}
            </button>

            <div style={{ marginTop: 16, borderTop: '1px solid #eee', paddingTop: 12 }}>
              <label>Add storage location</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input placeholder="Code (e.g. B-02)" value={newLoc.code} onChange={(e) => setNewLoc({ ...newLoc, code: e.target.value })} />
                <input placeholder="Name" value={newLoc.name} onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })} />
                <button className="btn btn-outline btn-sm" onClick={handleAddLocation} title="Add location"><Plus size={14} /></button>
              </div>
              {locError && <div style={{ color: '#dc2626', marginTop: 6 }}>{locError}</div>}
              <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>Locations are shared by all products. A location can be deleted once it holds no stock.</div>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header"><span className="card-title">Transaction history</span></div>
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Reference</th>
              <th>Customer / Note</th>
              <th className="text-end">Qty</th>
              <th className="text-end">Unit price</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-muted">ยังไม่มีรายการเคลื่อนไหว</td></tr>
            ) : pgHist.pageItems.map((h) => (
              <tr key={h.key}>
                <td>{h.date || '—'}</td>
                <td>{h.type}</td>
                <td>{h.ref}</td>
                <td>{h.party || '—'}</td>
                <td className="text-end">{h.qty > 0 && h.type === 'Stock Receive' ? `+${h.qty}` : h.qty}</td>
                <td className="text-end">{h.unitPrice === null ? '—' : money(h.unitPrice)}</td>
                <td>{h.status || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pgHist} />
      </div>
    </div>
  );
}
