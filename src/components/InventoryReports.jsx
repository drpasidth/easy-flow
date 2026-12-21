import React, { useMemo, useState } from 'react';
import { DATE_RANGES, dateRangeBounds } from './StockIssueReceive';
import { UNASSIGNED } from '../utils/stockLocations';
import {
  stockOnHandRows, stockByLocationRows, movementsInRange, movementSummaryRows,
  inventoryTotals, locationLabel, MOVEMENT_TYPE_LABEL, exportInventoryExcel,
} from '../utils/inventoryReport';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

function Section({ title, right, children }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h3 style={{ margin: '0 0 12px' }}>{title}</h3>
        {right}
      </div>
      <div style={{ overflowX: 'auto' }}>{children}</div>
    </div>
  );
}

// Stock on hand, stock by location and stock movements, for the products and locations in the app.
export default function InventoryReports({ products = [], stockLocations = [], movements = [] }) {
  const [range, setRange] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loc, setLoc] = useState('all'); // 'all' | UNASSIGNED ('') | location code
  const invalid = !!from && !!to && from > to;

  const pickRange = (value) => {
    const b = dateRangeBounds(value);
    setRange(value);
    setFrom(b ? b.from : '');
    setTo(b ? b.to : '');
  };
  const changeDate = (which, value) => {
    if (which === 'from') setFrom(value); else setTo(value);
    setRange('custom');
  };

  const onHand = useMemo(() => stockOnHandRows(products), [products]);
  const totals = useMemo(() => inventoryTotals(onHand), [onHand]);
  const byLocation = useMemo(
    () => stockByLocationRows(products, stockLocations, loc === 'all' ? undefined : loc),
    [products, stockLocations, loc],
  );
  const locTotals = useMemo(() => inventoryTotals(byLocation.map((r) => ({ qty: r.qty, value: r.value }))), [byLocation]);
  const moves = useMemo(() => (invalid ? [] : movementsInRange(movements, from || null, to || null)), [movements, from, to, invalid]);
  const moveSummary = useMemo(() => movementSummaryRows(moves), [moves]);

  const locationOptions = [
    ...stockLocations.map((l) => ({ value: l.code, label: locationLabel(l.code, stockLocations) })),
    { value: UNASSIGNED, label: 'Unassigned' },
  ];

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div className="page-title">Inventory Reports (รายงานคลังสินค้า)</div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => exportInventoryExcel({ onHand, byLocation, movements: moves, stockLocations, from, to })}
          disabled={onHand.length === 0}
        >
          Export Excel
        </button>
      </div>

      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>Movement period</label>
          <select value={range} onChange={(e) => pickRange(e.target.value)}>
            {DATE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>From</label>
          <input type="date" value={from} max={to || undefined} onChange={(e) => changeDate('from', e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>To</label>
          <input type="date" value={to} min={from || undefined} onChange={(e) => changeDate('to', e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12 }}>Location (stock by location)</label>
          <select value={loc} onChange={(e) => setLoc(e.target.value)}>
            <option value="all">All locations</option>
            {locationOptions.map((o) => <option key={o.value || 'unassigned'} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {invalid && <div style={{ color: '#dc2626', fontSize: 13 }}>"From" must be on or before "To".</div>}
      </div>

      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card"><div className="stat-value">{totals.items}</div><div className="stat-label">Products</div></div>
        <div className="stat-card"><div className="stat-value">{qtyFmt(totals.qty)}</div><div className="stat-label">Total on hand (qty)</div></div>
        <div className="stat-card"><div className="stat-value">{money(totals.value)}</div><div className="stat-label">Stock value (cost)</div></div>
        <div className="stat-card"><div className="stat-value">{moves.length}</div><div className="stat-label">Movements in period</div></div>
      </div>

      <Section title="1. Stock on Hand (all locations)">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Product</th>
              <th>Unit</th>
              <th className="text-end">On hand</th>
              <th className="text-end">Unit cost</th>
              <th className="text-end">Value</th>
            </tr>
          </thead>
          <tbody>
            {onHand.length === 0 && <tr><td colSpan={6} className="text-center text-muted">No products</td></tr>}
            {onHand.map((r) => (
              <tr key={r.productId}>
                <td>{r.code || '-'}</td>
                <td>{r.name}</td>
                <td>{r.unit}</td>
                <td className="text-end" style={{ color: r.qty <= 0 ? '#dc2626' : undefined }}>{qtyFmt(r.qty)}</td>
                <td className="text-end">{money(r.cost)}</td>
                <td className="text-end">{money(r.value)}</td>
              </tr>
            ))}
          </tbody>
          {onHand.length > 0 && (
            <tfoot>
              <tr className="fw-semibold">
                <td colSpan={3} className="text-end">Total</td>
                <td className="text-end">{qtyFmt(totals.qty)}</td>
                <td></td>
                <td className="text-end">{money(totals.value)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </Section>

      <Section title="2. Stock by Location">
        <table className="table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Code</th>
              <th>Product</th>
              <th>Unit</th>
              <th className="text-end">Qty</th>
              <th className="text-end">Value</th>
            </tr>
          </thead>
          <tbody>
            {byLocation.length === 0 && <tr><td colSpan={6} className="text-center text-muted">No stock in this location</td></tr>}
            {byLocation.map((r) => (
              <tr key={`${r.location}-${r.productId}`}>
                <td>{r.locationName}</td>
                <td>{r.code || '-'}</td>
                <td>{r.name}</td>
                <td>{r.unit}</td>
                <td className="text-end">{qtyFmt(r.qty)}</td>
                <td className="text-end">{money(r.value)}</td>
              </tr>
            ))}
          </tbody>
          {byLocation.length > 0 && (
            <tfoot>
              <tr className="fw-semibold">
                <td colSpan={4} className="text-end">Total</td>
                <td className="text-end">{qtyFmt(locTotals.qty)}</td>
                <td className="text-end">{money(locTotals.value)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </Section>

      <Section title="3. Movement Summary (in period)">
        {invalid ? <div className="text-muted">Choose a valid period</div> : (
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
                <th>Unit</th>
                <th className="text-end">Received</th>
                <th className="text-end">Issued</th>
                <th className="text-end">Relocated</th>
              </tr>
            </thead>
            <tbody>
              {moveSummary.length === 0 && <tr><td colSpan={6} className="text-center text-muted">No movements in this period</td></tr>}
              {moveSummary.map((r) => (
                <tr key={r.key}>
                  <td>{r.code || '-'}</td>
                  <td>{r.name}</td>
                  <td>{r.unit}</td>
                  <td className="text-end">{qtyFmt(r.received)}</td>
                  <td className="text-end">{qtyFmt(r.issued)}</td>
                  <td className="text-end">{qtyFmt(r.transferred)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="4. Movement Log (in period)">
        {invalid ? <div className="text-muted">Choose a valid period</div> : (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Code</th>
                <th>Product</th>
                <th className="text-end">Qty</th>
                <th>Location</th>
                <th>To</th>
                <th>Ref</th>
              </tr>
            </thead>
            <tbody>
              {moves.length === 0 && <tr><td colSpan={8} className="text-center text-muted">No movements in this period</td></tr>}
              {moves.map((m) => (
                <tr key={m.id}>
                  <td>{m.date}</td>
                  <td>{MOVEMENT_TYPE_LABEL[m.type] || m.type}</td>
                  <td>{m.productCode}</td>
                  <td>{m.productName}</td>
                  <td className="text-end">{qtyFmt(m.qty)}</td>
                  <td>{locationLabel(m.location, stockLocations)}</td>
                  <td>{m.type === 'transfer' ? locationLabel(m.toLocation, stockLocations) : '—'}</td>
                  <td>{m.ref || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </div>
  );
}
