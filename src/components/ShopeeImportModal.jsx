import React, { useEffect, useMemo, useState } from 'react';

const todayISO = () => new Date().toISOString().slice(0, 10);
const daysAgoISO = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Modal: fetches Shopee orders from the server, lets the user edit them, then submits the checked ones.
// onSubmit(orders) receives the edited orders (each with items, sodate, customerName, ...).
export default function ShopeeImportModal({ onClose, onSubmit }) {
  const [from, setFrom] = useState(daysAgoISO(7));
  const [to, setTo] = useState(todayISO());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState([]); // [{ ...order, include: true, expanded: false }]
  const [pricesIncludeVat, setPricesIncludeVat] = useState(true);
  const [info, setInfo] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);

  // Replaces the API orders with a fresh fetch. Orders read from PDF files are kept.
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/shopee/orders?from=${from}&to=${to}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ดึงข้อมูลไม่สำเร็จ');
      const apiRows = (data.orders || []).map((o) => ({ ...o, include: true, expanded: false, source: 'api' }));
      setRows((prev) => [...prev.filter((r) => r.source === 'pdf'), ...apiRows]);
    } catch (err) {
      setError(err.message);
      setRows((prev) => prev.filter((r) => r.source === 'pdf'));
    } finally {
      setLoading(false);
    }
  };

  // Reads a Shopee shipping-label PDF on the server and adds its orders to the list.
  const importPdf = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setError('');
    setInfo('');
    setPdfBusy(true);
    try {
      const res = await fetch('/api/shopee/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf' },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'อ่าน PDF ไม่สำเร็จ');
      const orders = data.orders || [];
      const existing = new Set(rows.map((r) => r.shopeeOrderNo));
      const fresh = orders
        .filter((o) => !existing.has(o.shopeeOrderNo))
        .map((o) => ({ ...o, include: true, expanded: false, source: 'pdf' }));
      setRows((prev) => {
        const have = new Set(prev.map((r) => r.shopeeOrderNo));
        return [...prev, ...fresh.filter((o) => !have.has(o.shopeeOrderNo))];
      });
      const skipped = orders.length - fresh.length;
      const pages = (data.skippedPages || []).length;
      setInfo(`อ่าน PDF ได้ ${fresh.length} ออเดอร์ใหม่${skipped ? ` (ข้ามที่มีอยู่แล้ว ${skipped})` : ''}${pages ? ` · ไม่พบออเดอร์ ${pages} หน้า` : ''} — กรุณาใส่ราคาสินค้าก่อนส่ง`);
    } catch (err) {
      setError(err.message);
    } finally {
      setPdfBusy(false);
    }
  };

  useEffect(() => { load(); }, []); // first load with the default range

  const updateRow = (i, patch) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const updateItem = (i, j, patch) => setRows((prev) => prev.map((r, idx) => {
    if (idx !== i) return r;
    const items = r.items.map((it, k) => {
      if (k !== j) return it;
      const next = { ...it, ...patch };
      next.amount = Number(next.qty || 0) * Number(next.unitPrice || 0);
      return next;
    });
    return { ...r, items };
  }));

  const included = rows.filter((r) => r.include);
  const grandTotal = useMemo(
    () => included.reduce((s, r) => s + r.items.reduce((a, it) => a + Number(it.amount || 0), 0), 0),
    [rows], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const submit = () => {
    if (included.length === 0) return setError('เลือกอย่างน้อย 1 ออเดอร์');
    const bad = included.find((r) => !r.sodate || r.items.length === 0 || r.items.some((it) => !it.productName));
    if (bad) return setError(`ออเดอร์ ${bad.shopeeOrderNo}: กรุณาระบุวันที่และชื่อสินค้าให้ครบ`);
    onSubmit(included.map((r) => ({ ...r, pricesIncludeVat })));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white p-4 rounded shadow-lg w-full max-h-[90vh] overflow-auto" style={{ maxWidth: 1100 }}>
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-lg font-bold">Import Shopee Orders</h3>
          <button className="btn btn-sm btn-outline" onClick={onClose}>Close</button>
        </div>

        <div className="flex flex-wrap items-end gap-2 mb-3">
          <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className="btn btn-sm btn-outline" onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Fetch orders'}</button>
          <label className="btn btn-sm btn-outline" style={{ margin: 0 }}>
            {pdfBusy ? 'Reading PDF…' : 'Import PDF'}
            <input type="file" accept="application/pdf,.pdf" onChange={importPdf} disabled={pdfBusy} style={{ display: 'none' }} />
          </label>
          <label className="ml-auto flex items-center gap-1">
            <input type="checkbox" checked={pricesIncludeVat} onChange={(e) => setPricesIncludeVat(e.target.checked)} />
            Shopee prices include VAT
          </label>
        </div>

        {error && <div className="text-danger mb-2">{error}</div>}
        {info && <div className="mb-2" style={{ color: '#0f766e' }}>{info}</div>}

        <table className="table w-full text-sm">
          <thead>
            <tr>
              <th>Use</th>
              <th>Shopee Order</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th className="text-end">Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !loading && (
              <tr><td colSpan={7} className="text-center text-muted">No orders</td></tr>
            )}
            {rows.map((r, i) => {
              const amount = r.items.reduce((s, it) => s + Number(it.amount || 0), 0);
              return (
                <React.Fragment key={r.shopeeOrderNo}>
                  <tr style={{ opacity: r.include ? 1 : 0.5 }}>
                    <td><input type="checkbox" checked={r.include} onChange={(e) => updateRow(i, { include: e.target.checked })} /></td>
                    <td>{r.shopeeOrderNo}</td>
                    <td><input type="date" value={r.sodate} onChange={(e) => updateRow(i, { sodate: e.target.value })} /></td>
                    <td><input value={r.customerName} onChange={(e) => updateRow(i, { customerName: e.target.value })} /></td>
                    <td>{r.items.length} item(s)</td>
                    <td className="text-end">{money(amount)}</td>
                    <td><button className="btn btn-sm btn-outline" onClick={() => updateRow(i, { expanded: !r.expanded })}>{r.expanded ? 'Hide' : 'Edit'}</button></td>
                  </tr>
                  {r.expanded && (
                    <tr>
                      <td></td>
                      <td colSpan={6}>
                        <div className="mb-2">
                          <label>Phone <input value={r.customerPhone} onChange={(e) => updateRow(i, { customerPhone: e.target.value })} /></label>{' '}
                          <label>Address <input style={{ width: 420 }} value={r.customerAddress} onChange={(e) => updateRow(i, { customerAddress: e.target.value })} /></label>
                        </div>
                        <table className="table w-full text-sm">
                          <thead>
                            <tr><th>Product</th><th>SKU</th><th className="text-end">Qty</th><th className="text-end">Unit price</th><th className="text-end">Amount</th></tr>
                          </thead>
                          <tbody>
                            {r.items.map((it, j) => (
                              <tr key={j}>
                                <td><input style={{ width: '100%' }} value={it.productName} onChange={(e) => updateItem(i, j, { productName: e.target.value })} /></td>
                                <td><input value={it.productCode} onChange={(e) => updateItem(i, j, { productCode: e.target.value })} /></td>
                                <td className="text-end"><input type="number" min="0" style={{ width: 80 }} value={it.qty} onChange={(e) => updateItem(i, j, { qty: e.target.value })} /></td>
                                <td className="text-end"><input type="number" min="0" step="0.01" style={{ width: 110 }} value={it.unitPrice} onChange={(e) => updateItem(i, j, { unitPrice: e.target.value })} /></td>
                                <td className="text-end">{money(it.amount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        <div className="flex justify-between items-center mt-4">
          <span className="text-muted">{included.length} order(s) selected · total {money(grandTotal)}</span>
          <div className="flex gap-2">
            <button className="btn btn-sm btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn btn-sm btn-primary" onClick={submit} disabled={included.length === 0}>Submit {included.length} order(s)</button>
          </div>
        </div>
      </div>
    </div>
  );
}
