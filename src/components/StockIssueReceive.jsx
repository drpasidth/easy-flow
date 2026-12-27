import React, { useEffect, useState } from 'react';
import { locationOnHand, lotBalances, UNASSIGNED } from '../utils/stockLocations';
import { findProductByBarcode, BARCODE_TYPES } from '../utils/barcodeLookup';
import Pagination, { usePagination } from './Pagination';

const todayStr = () => new Date().toISOString().slice(0, 10);

// Local date as YYYY-MM-DD (avoids the UTC shift of toISOString near midnight).
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const DATE_RANGES = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'last2', label: 'Last two days' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom (From – To)' },
];

// Returns { from, to } (YYYY-MM-DD, inclusive) for a range, or null for 'all'.
// Week starts on Monday. Last two days = yesterday and today.
export function dateRangeBounds(range, now = new Date()) {
  const to = localDate(now);
  const start = (y, m, d) => localDate(new Date(y, m, d));
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (range) {
    case 'today': return { from: to, to };
    case 'last2': return { from: start(y, m, now.getDate() - 1), to };
    case 'week': return { from: start(y, m, now.getDate() - ((now.getDay() + 6) % 7)), to };
    case 'month': return { from: start(y, m, 1), to };
    case 'quarter': return { from: start(y, Math.floor(m / 3) * 3, 1), to };
    case 'year': return { from: start(y, 0, 1), to };
    default: return null;
  }
}
const EMPTY = { date: todayStr(), productId: '', location: '', lot: '', productionLot: '', qty: 1, ref: '', note: '' };

// Manual stock receive / issue by location, scan receiving, plus a log of all stock movements.
// Delivery Notes also issue stock (see App.jsx).
export default function StockIssueReceive({ products, purchaseOrders = [], deliveryNotes = [], issueRequest = null, movements, stockLocations, productionLots = [], onMoveStock, onReceiveScanned, onReceivePo, onDeleteMovement }) {
  // Open production lots for the Issue form (closed lots cannot take new materials).
  const openProductionLots = productionLots.filter((l) => l && l.id != null && l.status !== 'closed');
  // PO numbers for the Reference dropdown ("--" = none).
  const poOptions = purchaseOrders.map((o) => ({ value: o.no, label: `${o.no}${o.vendorName ? ` - ${o.vendorName}` : ''}` }));
  const PoSelect = ({ value, onChange }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">-- ไม่มี (--) --</option>
      {poOptions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      {value && !poOptions.some((p) => p.value === value) && <option value={value}>{value}</option>}
    </select>
  );
  // Delivery Note numbers for the Reference dropdown on Issue ("--" = none).
  const dnOptions = deliveryNotes.map((d) => ({ value: d.no, label: `${d.no}${d.customerName ? ` - ${d.customerName}` : ''}${d.status === 'issued' ? ' (ตัดสต็อกแล้ว)' : ''}` }));
  const DnSelect = ({ value, onChange }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">-- ไม่มี (--) --</option>
      {dnOptions.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
      {value && !dnOptions.some((d) => d.value === value) && <option value={value}>{value}</option>}
    </select>
  );
  const [movError, setMovError] = useState('');
  const [poModal, setPoModal] = useState(null); // PO being received in the modal
  const [poMsg, setPoMsg] = useState('');
  const openPoModal = (no) => {
    const po = purchaseOrders.find((o) => o.no === no);
    if (po) setPoModal(po);
  };

  const deleteMovementRow = (m) => {
    if (!window.confirm(`ลบรายการ ${m.type === 'issue' ? 'Issue' : m.type === 'transfer' ? 'Relocate' : 'Receive'} ${m.productCode} จำนวน ${m.qty} ?\nสต็อกจะถูกปรับกลับตามรายการนี้`)) return;
    const err = onDeleteMovement(m.id);
    setMovError(err || '');
  };

  // A request from a Delivery Note (Issue button) opens Issue mode with that DN as the reference.
  const [mode, setMode] = useState(issueRequest ? 'issue' : 'receive'); // 'receive' | 'issue' | 'scan'
  const [form, setForm] = useState(issueRequest ? { ...EMPTY, ref: issueRequest.ref } : EMPTY);
  const [error, setError] = useState('');
  const selectedProductionLot = productionLots.find((l) => l && l.no === form.productionLot);
  useEffect(() => {
    if (!issueRequest) return;
    setMode('issue');
    setForm({ ...EMPTY, ref: issueRequest.ref });
    setError('');
  }, [issueRequest]);
  const [filter, setFilter] = useState('all');
  const [range, setRange] = useState('all'); // date interval preset for the movement list
  const [dateFrom, setDateFrom] = useState(''); // YYYY-MM-DD, inclusive ('' = no limit)
  const [dateTo, setDateTo] = useState('');     // YYYY-MM-DD, inclusive ('' = no limit)

  // A preset fills From / To; From / To can also be typed, which switches to Custom.
  const pickRange = (value) => {
    const b = dateRangeBounds(value);
    setRange(value);
    setDateFrom(b ? b.from : '');
    setDateTo(b ? b.to : '');
  };
  const changeDate = (which, value) => {
    if (which === 'from') setDateFrom(value); else setDateTo(value);
    setRange('custom');
  };
  const [scan, setScan] = useState('');
  const [scanMsg, setScanMsg] = useState('');
  // Scan receiving page
  const [scanLoc, setScanLoc] = useState('');     // destination warehouse / location
  const [scanRef, setScanRef] = useState('');
  const [scanLot, setScanLot] = useState('');     // Lot / Batch no. for the scanned items (optional)
  const [scanType, setScanType] = useState('auto'); // which barcode the scanner reads
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanMsgOk, setScanMsgOk] = useState('');
  const [scanRows, setScanRows] = useState([]);   // temporary table, not yet in stock

  // Barcode scanner types the digits and presses Enter: select the matching product.
  const handleScan = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const hit = findProductByBarcode(products, scan);
    if (!hit) {
      setScanMsg(`ไม่พบสินค้าจากบาร์โค้ด ${scan.trim()}`);
    } else {
      setForm({ ...form, productId: hit.id, location: '', lot: '' });
      setError('');
      setScanMsg(`สแกนพบสินค้า: ${hit.code} - ${hit.name}`);
    }
    setScan('');
  };

  // Scan receiving: each scan adds 1 unit to the temporary table (not yet in stock).
  const handleReceiveScan = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = scanInput.trim();
    setScanInput('');
    if (!code) return;
    if (!scanLoc) return setScanError('กรุณาเลือกคลัง/ที่เก็บก่อนสแกน');
    const hit = findProductByBarcode(products, code, scanType);
    if (!hit) return setScanError(`ไม่พบสินค้าจากบาร์โค้ด ${code} (ประเภท: ${BARCODE_TYPES.find((t) => t.value === scanType).label})`);
    setScanError('');
    setScanMsgOk('');
    setScanRows((rows) => {
      const lot = scanLot.trim();
      const i = rows.findIndex((r) => r.productId === hit.id && r.location === scanLoc && (r.lot || '') === lot);
      if (i >= 0) return rows.map((r, j) => (j === i ? { ...r, qty: r.qty + 1 } : r));
      return [...rows, {
        key: `${Date.now()}-${Math.random()}`, productId: hit.id, code: hit.code,
        name: hit.name, unit: hit.unit || '', location: scanLoc, lot, qty: 1,
        barcode: hit.barcode || code, // saved product barcode, or the value that was scanned
      }];
    });
  };

  const deleteScanRow = (key) => setScanRows((rows) => rows.filter((r) => r.key !== key));
  // +/- buttons fix a double scan; quantity never drops below 1 (use ลบ to remove the row).
  const changeScanQty = (key, delta) =>
    setScanRows((rows) => rows.map((r) => (r.key === key ? { ...r, qty: Math.max(1, r.qty + delta) } : r)));
  const scanTotalQty = scanRows.reduce((s, r) => s + r.qty, 0);

  // Submit: receive every temporary row into the selected warehouse / location.
  const submitScanRows = () => {
    if (scanRows.length === 0) return setScanError('ยังไม่มีรายการที่จะบันทึก');
    const err = onReceiveScanned(scanRows.map((r) => ({
      productId: r.productId, qty: r.qty, location: r.location, lot: r.lot || '', ref: scanRef.trim(),
    })));
    if (err) return setScanError(err);
    setScanMsgOk(`รับเข้า ${scanRows.length} รายการ (${scanRows.reduce((s, r) => s + r.qty, 0)} ชิ้น) เรียบร้อยแล้ว`);
    setScanRows([]);
    setScanError('');
  };

  // Issue mode: the chosen Delivery Note's items, all shown so the user can see what to issue.
  const selectedDN = mode === 'issue' && form.ref ? deliveryNotes.find((d) => d.no === form.ref) : null;
  const dnItems = selectedDN ? (selectedDN.items || []) : [];

  const selected = products.find((p) => String(p.id) === String(form.productId));
  const selectedLoc = selected && form.location !== '' ? locationOnHand(selected, form.location) : null;

  const handleSubmit = () => {
    if (!form.date) return setError('กรุณาระบุวันที่');
    if (!selected) return setError('กรุณาเลือกสินค้า');
    if (!form.location) return setError('กรุณาเลือกที่เก็บ');
    const err = onMoveStock(mode, {
      date: form.date, productId: selected.id, qty: form.qty, location: form.location,
      lot: form.lot.trim(), ref: form.ref.trim(), note: form.note.trim(),
      productionLot: mode === 'issue' ? form.productionLot : '',
    });
    if (err) return setError(err);
    // Keep the date, location and production lot so several items can be issued into the same lot.
    setForm({ ...EMPTY, date: form.date, location: form.location, productionLot: mode === 'issue' ? form.productionLot : '' });
    setError('');
  };

  const shown = movements.filter((m) =>
    (filter === 'all' || m.type === filter) &&
    (!dateFrom || m.date >= dateFrom) &&
    (!dateTo || m.date <= dateTo));
  const pgScan = usePagination(scanRows);
  const pgMov = usePagination(shown);
  const locName = (code) => {
    if (code === undefined || code === null || code === UNASSIGNED) return code === UNASSIGNED ? 'Unassigned' : '—';
    return stockLocations.find((l) => l.code === code)?.name ? `${code} (${stockLocations.find((l) => l.code === code).name})` : code;
  };

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title">Stock Issue / Receive</div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className={`btn btn-sm ${mode === 'receive' ? 'btn-primary' : 'btn-outline'}`} onClick={() => { setMode('receive'); setError(''); setForm({ ...form, ref: '' }); }}>Receive</button>
          <button className={`btn btn-sm ${mode === 'issue' ? 'btn-primary' : 'btn-outline'}`} onClick={() => { setMode('issue'); setError(''); setForm({ ...form, ref: '' }); }}>Issue</button>
          <button className={`btn btn-sm ${mode === 'scan' ? 'btn-primary' : 'btn-outline'}`} onClick={() => { setMode('scan'); setScanError(''); setScanMsgOk(''); }}>Scan receive</button>
        </div>

        {mode === 'scan' ? (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div>
                <label>Warehouse / Location *</label>
                <select value={scanLoc} onChange={(e) => setScanLoc(e.target.value)}>
                  <option value="">-- เลือกคลัง/ที่เก็บ --</option>
                  {stockLocations.map((l) => <option key={l.code} value={l.code}>{l.code} - {l.name}</option>)}
                </select>
              </div>
              <div>
                <label>Reference (PO no.)</label>
                <PoSelect value={scanRef} onChange={setScanRef} />
              </div>
              <div>
                <label>Lot / Batch no. (optional)</label>
                <input
                  placeholder="เช่น LOT-2026-001"
                  value={scanLot}
                  onChange={(e) => setScanLot(e.target.value)}
                />
              </div>
              <div>
                <label>Barcode type</label>
                <select value={scanType} onChange={(e) => setScanType(e.target.value)}>
                  {BARCODE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label>Scan barcode (1 scan = 1 unit)</label>
                <input
                  autoFocus
                  placeholder="สแกนบาร์โค้ดทีละชิ้น แล้วกด Enter"
                  value={scanInput}
                  disabled={!scanLoc}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={handleReceiveScan}
                />
              </div>
            </div>
            {scanError && <div style={{ color: '#dc2626', marginTop: 8 }}>{scanError}</div>}
            {scanMsgOk && <div style={{ color: '#16a34a', marginTop: 8 }}>{scanMsgOk}</div>}

            <table className="table" style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th style={{ width: 50 }}>No.</th>
                  <th>Code</th>
                  <th>Barcode</th>
                  <th>Product</th>
                  <th>Lot / Batch</th>
                  <th className="text-end">Qty</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {scanRows.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-muted">ยังไม่มีรายการที่สแกน</td></tr>
                ) : pgScan.pageItems.map((r, i) => (
                  <tr key={r.key}>
                    <td>{(pgScan.page - 1) * pgScan.pageSize + i + 1}</td>
                    <td>{r.code}</td>
                    <td>{r.barcode || '—'}</td>
                    <td>{r.name}</td>
                    <td>{r.lot || '—'}</td>
                    <td className="text-end">
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" type="button" onClick={() => changeScanQty(r.key, -1)} disabled={r.qty <= 1} title="ลด 1">−</button>
                        <span style={{ minWidth: 40, textAlign: 'center' }}>{r.qty} {r.unit}</span>
                        <button className="btn btn-outline btn-sm" type="button" onClick={() => changeScanQty(r.key, 1)} title="เพิ่ม 1">+</button>
                      </div>
                    </td>
                    <td className="text-end">
                      <button className="btn btn-outline btn-sm" onClick={() => deleteScanRow(r.key)}>ลบ</button>
                    </td>
                  </tr>
                ))}
              </tbody>
              {scanRows.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan={5} className="text-end"><b>Total</b></td>
                    <td className="text-end"><b>{scanTotalQty}</b></td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
            <Pagination pg={pgScan} />
            <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
              <button className="btn btn-primary" disabled={scanRows.length === 0} onClick={submitScanRows}>
                Submit (รับเข้าคลัง)
              </button>
              <span className="text-muted" style={{ fontSize: '0.9em' }}>
                รายการในตารางยังไม่เข้าสต็อก จนกว่าจะกด Submit
              </span>
            </div>
          </div>
        ) : (
        <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 12 }}>
          {mode === 'issue' && (
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Production Lot (เบิกเข้า Lot การผลิต)</label>
              <select value={form.productionLot} onChange={(e) => setForm({ ...form, productionLot: e.target.value })}>
                <option value="">-- ไม่ใช่การเบิกเข้า Lot (เบิกทั่วไป) --</option>
                {openProductionLots.map((l) => <option key={l.id} value={l.no}>{l.no} · {l.productName || '—'}</option>)}
                {form.productionLot && !openProductionLots.some((l) => l.no === form.productionLot) && <option value={form.productionLot}>{form.productionLot}</option>}
              </select>
              {selectedProductionLot && (
                <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>
                  รายการเบิกนี้จะถูกบันทึกเป็นวัตถุดิบของ Lot {selectedProductionLot.no} ({selectedProductionLot.productName || '—'}) — ต้นทุนจะไปแสดงที่ Production Costing
                </div>
              )}
              {openProductionLots.length === 0 && <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>ยังไม่มี Production Lot ที่กำลังผลิต — สร้างได้ที่ Production Costing</div>}
            </div>
          )}
          <div style={{ gridColumn: 'span 2' }}>
            <label>Scan barcode (EAN-13 / Factory / Code 128)</label>
            <input
              placeholder="สแกนบาร์โค้ดที่นี่ แล้วกด Enter"
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              onKeyDown={handleScan}
            />
            {scanMsg && <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>{scanMsg}</div>}
          </div>
          <div>
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label>Product *</label>
            <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value, location: '', lot: '' })}>
              <option value="">-- เลือกสินค้า --</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
            </select>
            {selected && <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>On hand (total): {selected.onHand} {selected.unit}</div>}
          </div>
          <div>
            <label>Location *</label>
            <select value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
              <option value="">-- เลือกที่เก็บ --</option>
              {stockLocations.map((l) => <option key={l.code} value={l.code}>{l.code} - {l.name}</option>)}
            </select>
            {selectedLoc !== null && <div className="text-muted" style={{ fontSize: '0.85em', marginTop: 4 }}>Here: {selectedLoc} {selected.unit}</div>}
          </div>
          <div>
            {mode === 'receive' ? (
              <>
                <label>Lot / Batch no.</label>
                <input placeholder="ไม่บังคับ" value={form.lot} onChange={(e) => setForm({ ...form, lot: e.target.value })} />
              </>
            ) : (
              <>
                <label>Lot / Batch</label>
                <select value={form.lot} onChange={(e) => setForm({ ...form, lot: e.target.value })} disabled={!selected}>
                  <option value="">-- ไม่ระบุ (ใช้ Lot เก่าสุดก่อน) --</option>
                  {selected && lotBalances(selected, form.location === '' ? undefined : form.location).map((b) => (
                    <option key={b.lot} value={b.lot}>{b.lot} (คงเหลือ {b.qty} {selected.unit})</option>
                  ))}
                </select>
              </>
            )}
          </div>
          <div>
            <label>Quantity *</label>
            <input type="number" min="0" step="0.01" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
          </div>
          <div>
            {mode === 'issue' ? (
              <>
                <label>Reference (Delivery Note)</label>
                <DnSelect value={form.ref} onChange={(v) => setForm({ ...form, ref: v })} />
              </>
            ) : (
              <>
                <label>Reference (PO no.)</label>
                <PoSelect
                  value={form.ref}
                  onChange={(v) => {
                    setForm({ ...form, ref: v });
                    if (mode === 'receive' && v) openPoModal(v);
                  }}
                />
              </>
            )}
          </div>
          <div>
            <label>Note</label>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
        </div>
        {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
        {poMsg && <div style={{ color: '#16a34a', marginTop: 8 }}>{poMsg}</div>}
        {selectedDN && (
          <div style={{ marginTop: 12 }}>
            <div className="text-muted" style={{ fontSize: '0.9em', marginBottom: 4 }}>
              Items in {selectedDN.no}{selectedDN.customerName ? ` - ${selectedDN.customerName}` : ''} ({dnItems.length} items)
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 50 }}>No.</th>
                  <th>Code</th>
                  <th>Product</th>
                  <th className="text-end">Qty</th>
                  <th>Unit</th>
                </tr>
              </thead>
              <tbody>
                {dnItems.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-muted">ไม่มีรายการในใบส่งของนี้</td></tr>
                ) : dnItems.map((it, i) => (
                  <tr key={`${it.productId || it.productName || 'row'}-${i}`}>
                    <td>{i + 1}</td>
                    <td>{it.productCode || '—'}</td>
                    <td>
                      {it.productName || '—'}
                      {it.description && <div className="text-muted" style={{ fontSize: '0.85em' }}>{it.description}</div>}
                    </td>
                    <td className="text-end">{it.qty}</td>
                    <td>{it.unit || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={handleSubmit}>{mode === 'receive' ? 'Receive stock' : 'Issue stock'}</button>
          <span className="text-muted" style={{ fontSize: '0.9em' }}>
            Delivery Notes issue stock automatically from the locations that hold it.
          </span>
        </div>
        </>
        )}
      </div>

      <div className="card">
        <div style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'center' }}>
          <span className="card-title" style={{ flex: 1 }}>Stock movements</span>
          <select value={range} onChange={(e) => pickRange(e.target.value)} title="ช่วงวันที่">
            {DATE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <label style={{ margin: 0 }}>From</label>
          <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => changeDate('from', e.target.value)} />
          <label style={{ margin: 0 }}>To</label>
          <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => changeDate('to', e.target.value)} />
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="issue">Issued</option>
            <option value="receive">Received</option>
            <option value="transfer">Relocated</option>
          </select>
        </div>
        {movError && <div style={{ color: '#dc2626', marginBottom: 8 }}>{movError}</div>}
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Code</th>
              <th>Product</th>
              <th>Location</th>
              <th>Lot / Batch</th>
              <th className="text-end">Qty</th>
              <th>Reference</th>
              <th>Note</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={10} className="text-center text-muted">No stock movements</td></tr>
            ) : pgMov.pageItems.map((m) => (
              <tr key={m.id}>
                <td>{m.date}</td>
                <td>
                  <span className={`badge ${m.type === 'issue' ? 'badge-draft' : 'badge-confirmed'}`}>
                    {m.type === 'issue' ? 'Issue' : m.type === 'transfer' ? 'Relocate' : 'Receive'}
                  </span>
                </td>
                <td>{m.productCode}</td>
                <td>{m.productName}</td>
                <td>{m.type === 'transfer' ? `${locName(m.location)} → ${locName(m.toLocation)}` : locName(m.location)}</td>
                <td>{m.lot || (m.pieces && m.pieces.some((x) => x.lot) ? m.pieces.filter((x) => x.lot).map((x) => x.lot).join(', ') : '—')}</td>
                <td className="text-end">{m.type === 'issue' ? '-' : m.type === 'transfer' ? '' : '+'}{m.qty}</td>
                <td>
                  {m.ref || '—'}
                  {m.productionLot && <div className="text-muted" style={{ fontSize: '0.85em' }}>Prod. Lot {m.productionLot}</div>}
                </td>
                <td>{m.note || '—'}</td>
                <td className="text-end">
                  <button className="btn btn-outline btn-sm" onClick={() => deleteMovementRow(m)}>ลบ</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination pg={pgMov} />
      </div>

      {poModal && (
        <PoReceiveModal
          po={poModal}
          products={products}
          stockLocations={stockLocations}
          onClose={() => setPoModal(null)}
          onTransfer={(lines) => {
            const err = onReceivePo(poModal, lines);
            if (!err) {
              setPoMsg(`Transferred ${lines.length} line(s) from ${poModal.no} to stock and created the purchase JV.`);
              setForm({ ...form, ref: '' });
              setPoModal(null);
            }
            return err;
          }}
        />
      )}
    </div>
  );
}

// Modal listing the items of a PO for receiving. Quantities, locations and extra items can be edited.
// Any difference from the PO is flagged and listed before the stock is transferred.
function PoReceiveModal({ po, products, stockLocations, onClose, onTransfer }) {
  const productOf = (id) => products.find((p) => String(p.id) === String(id));
  const [rows, setRows] = useState(() => (po.items || []).map((it, i) => {
    const p = productOf(it.productId);
    return {
      key: `po-${i}`, fromPo: true, productId: it.productId,
      code: p?.code || '', name: p?.name || it.description || '', unit: it.unit || p?.unit || '',
      orderedQty: Number(it.qty) || 0, qty: Number(it.qty) || 0, location: '', lot: '',
      unitCost: Number(it.unitCost) || 0,
    };
  }));
  const [addId, setAddId] = useState('');
  const [error, setError] = useState('');

  const setRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key) => setRows((rs) => rs.filter((r) => r.key !== key));
  const addProduct = () => {
    const p = productOf(addId);
    if (!p) return;
    setRows((rs) => [...rs, {
      key: `x-${Date.now()}`, fromPo: false, productId: p.id, code: p.code, name: p.name,
      unit: p.unit || '', orderedQty: 0, qty: 1, location: '', lot: '', unitCost: 0,
    }]);
    setAddId('');
  };

  // Discrepancy check against the PO.
  const statusOf = (r) => {
    const q = Number(r.qty) || 0;
    if (!r.fromPo) return { text: 'Not on PO (extra item)', bad: true };
    if (!productOf(r.productId)) return { text: 'Product not found in master data', bad: true };
    if (q === 0) return { text: 'Not received', bad: true };
    if (q !== r.orderedQty) return { text: `Qty differs (ordered ${r.orderedQty})`, bad: true };
    return { text: 'OK', bad: false };
  };
  const issues = rows.map((r) => ({ r, s: statusOf(r) })).filter((x) => x.s.bad);

  const submit = () => {
    const lines = rows
      .filter((r) => Number(r.qty) > 0)
      .map((r) => ({ productId: r.productId, qty: Number(r.qty), location: r.location, lot: (r.lot || '').trim(), ref: po.no, unitCost: r.unitCost }));
    if (lines.length === 0) return setError('ไม่มีจำนวนที่จะรับเข้าสต็อก');
    if (lines.some((l) => !l.location)) return setError('กรุณาเลือกที่เก็บให้ครบทุกรายการที่รับเข้า');
    if (issues.length) {
      const list = issues.map((x) => `- ${x.r.code || x.r.name}: ${x.s.text}`).join('\n');
      if (!window.confirm(`พบความไม่ตรงกับ PO ${po.no} (${issues.length} รายการ):\n${list}\n\nต้องการรับเข้าสต็อกต่อหรือไม่?`)) return;
    }
    const err = onTransfer(lines);
    if (err) setError(err);
  };

  const cell = { padding: '6px 8px', verticalAlign: 'middle' };
  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: '#fff', borderRadius: 8, width: 'min(960px, 95vw)', maxHeight: '90vh', overflow: 'auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Receive from {po.no}{po.vendorName ? ` – ${po.vendorName}` : ''}</div>
          <button className="btn btn-outline btn-sm" onClick={onClose}>×</button>
        </div>

        {issues.length === 0 ? (
          <div style={{ background: '#f0fdf4', border: '1px solid #16a34a', color: '#166534', borderRadius: 6, padding: '8px 12px', marginBottom: 12 }}>
            ทุกรายการและจำนวนตรงกับ PO
          </div>
        ) : (
          <div style={{ background: '#fffbeb', border: '1px solid #d97706', color: '#92400e', borderRadius: 6, padding: '8px 12px', marginBottom: 12 }}>
            <b>พบความไม่ตรงกับ PO {issues.length} รายการ</b>
            <ul style={{ margin: '4px 0 0 18px' }}>
              {issues.map((x) => <li key={x.r.key}>{x.r.code || x.r.name}: {x.s.text}</li>)}
            </ul>
          </div>
        )}

        <table className="table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>No.</th>
              <th>Code</th>
              <th>Product</th>
              <th className="text-end">Ordered</th>
              <th className="text-end" style={{ width: 110 }}>Received</th>
              <th style={{ width: 200 }}>Location *</th>
              <th style={{ width: 140 }}>Lot / Batch</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={9} className="text-center text-muted">ไม่มีรายการ</td></tr>}
            {rows.map((r, i) => {
              const s = statusOf(r);
              return (
                <tr key={r.key} style={s.bad ? { background: '#fffbeb' } : undefined}>
                  <td style={cell}>{i + 1}</td>
                  <td style={cell}>{r.code || '—'}</td>
                  <td style={cell}>{r.name}</td>
                  <td style={cell} className="text-end">{r.fromPo ? `${r.orderedQty} ${r.unit}` : '—'}</td>
                  <td style={cell}>
                    <input type="number" min="0" step="any" value={r.qty} onChange={(e) => setRow(r.key, { qty: e.target.value })} />
                  </td>
                  <td style={cell}>
                    <select value={r.location} onChange={(e) => setRow(r.key, { location: e.target.value })}>
                      <option value="">-- เลือกที่เก็บ --</option>
                      {stockLocations.map((l) => <option key={l.code} value={l.code}>{l.code} - {l.name}</option>)}
                    </select>
                  </td>
                  <td style={cell}>
                    <input placeholder="ไม่บังคับ" value={r.lot || ''} onChange={(e) => setRow(r.key, { lot: e.target.value })} />
                  </td>
                  <td style={{ ...cell, color: s.bad ? '#b45309' : '#166534', fontSize: '0.9em' }}>{s.text}</td>
                  <td style={cell}>
                    {!r.fromPo && <button className="btn btn-outline btn-sm" onClick={() => removeRow(r.key)}>ลบ</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
          <select value={addId} onChange={(e) => setAddId(e.target.value)} style={{ flex: 1 }}>
            <option value="">-- เพิ่มสินค้าที่ไม่อยู่ใน PO --</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
          </select>
          <button className="btn btn-outline" disabled={!addId} onClick={addProduct}>+ Add item</button>
        </div>

        {error && <div style={{ color: '#dc2626', marginTop: 8 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit}>Transfer to Stock</button>
        </div>
      </div>
    </div>
  );
}
