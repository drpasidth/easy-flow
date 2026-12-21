// Stock by location and by lot/batch.
// product.onHand is the total. product.locations is { [locationCode]: qty }.
// Any part of onHand not held in a listed location is "Unassigned" (code '').
// product.lots is [{ loc, lot, qty }] and holds only stock that was received with a lot/batch number.
// Stock at a location that has no lot row is untagged (no lot). Invariant: for each location,
// the sum of its lot rows never exceeds the location's quantity.

export const UNASSIGNED = '';
export const NO_LOT = '';

export const locationMap = (p) => (p && p.locations && typeof p.locations === 'object' ? p.locations : {});
export const lotRows = (p) => (p && Array.isArray(p.lots) ? p.lots.filter((r) => r && r.lot && Number(r.qty) > 0) : []);

export const unassignedQty = (p) => {
  const held = Object.values(locationMap(p)).reduce((s, v) => s + (Number(v) || 0), 0);
  return Math.max(0, (Number(p.onHand) || 0) - held);
};

export const locationOnHand = (p, loc) =>
  loc === UNASSIGNED ? unassignedQty(p) : (Number(locationMap(p)[loc]) || 0);

const lotSumAt = (p, loc) => lotRows(p).filter((r) => r.loc === loc).reduce((s, r) => s + Number(r.qty), 0);
export const lotQtyAt = (p, loc, lot) =>
  lotRows(p).filter((r) => r.loc === loc && r.lot === lot).reduce((s, r) => s + Number(r.qty), 0);

// Lot balances for the picker: [{ lot, qty }] (optionally only at one location), sorted by lot name.
export function lotBalances(p, loc) {
  const sums = {};
  lotRows(p).forEach((r) => {
    if (loc !== undefined && loc !== null && r.loc !== loc) return;
    sums[r.lot] = (sums[r.lot] || 0) + Number(r.qty);
  });
  return Object.keys(sums).sort().map((lot) => ({ lot, qty: sums[lot] }));
}

// Whether one allocation piece { loc, lot, qty } can be taken out of the product right now.
export function pieceAvailable(p, { loc, lot, qty }) {
  const q = Number(qty) || 0;
  if (lot) return lotQtyAt(p, loc, lot) >= q;
  return locationOnHand(p, loc) - lotSumAt(p, loc) >= q;
}

// Works out where an issue of `qty` comes from. Returns pieces [{ loc, lot, qty }] or null if not enough.
// With a location: only that location. With a lot: only that lot.
// Without a lot: locations with most stock first, then unassigned. Within a location, untagged stock goes first,
// then lots oldest-received first.
// allowNegative: when stock is short, the rest is issued anyway as an untagged piece at the chosen
// location (or Unassigned), which makes that balance negative.
export function allocateIssue(p, qty, loc, lot, allowNegative = false) {
  const q = Number(qty);
  const lotGiven = lot !== undefined && lot !== null && lot !== NO_LOT;
  let candidates;
  if (loc !== undefined && loc !== null) {
    candidates = [loc];
  } else {
    const avail = (code) => (lotGiven ? lotQtyAt(p, code, lot) : locationOnHand(p, code));
    candidates = Object.keys(locationMap(p))
      .filter((code) => avail(code) > 0)
      .sort((a, b) => avail(b) - avail(a));
    candidates.push(UNASSIGNED);
  }
  let rest = q;
  const pieces = [];
  const take = (code, lotName, avail) => {
    const t = Math.min(avail, rest);
    if (t > 0) { pieces.push({ loc: code, lot: lotName, qty: t }); rest -= t; }
  };
  for (const code of candidates) {
    if (rest <= 0) break;
    if (lotGiven) {
      take(code, lot, lotQtyAt(p, code, lot));
    } else {
      take(code, NO_LOT, Math.max(0, locationOnHand(p, code) - lotSumAt(p, code)));
      lotRows(p).filter((r) => r.loc === code).forEach((r) => take(code, r.lot, Number(r.qty)));
    }
  }
  if (rest > 0) {
    if (!allowNegative) return null;
    pieces.push({ loc: loc ?? UNASSIGNED, lot: NO_LOT, qty: rest });
  }
  return pieces;
}

// Moves allocation pieces from one location to another. Total on hand does not change.
export function moveAllocation(p, pieces, from, to) {
  const out = pieces.map((x) => ({ ...x, qty: Number(x.qty) }));
  const removed = applyAllocation(p, out.map((x) => ({ ...x, loc: from })), -1);
  const moved = applyAllocation(removed, out.map((x) => ({ ...x, loc: to })), 1);
  return { ...moved, onHand: p.onHand };
}

// Moves `qty` from one location to another (untagged or lot-aware, oldest lot first). Total on hand does not change.
export function transferStock(p, qty, from, to, lot) {
  const pieces = allocateIssue(p, qty, from, lot) || [{ loc: from, lot: NO_LOT, qty }];
  return moveAllocation(p, pieces, from, to);
}

// Applies allocation pieces to a product. sign: +1 receive, -1 issue. Each piece: { loc, lot?, qty }.
export function applyAllocation(p, allocations, sign) {
  const locs = { ...locationMap(p) };
  const lots = lotRows(p).map((r) => ({ ...r }));
  let total = 0;
  allocations.forEach(({ loc, lot, qty }) => {
    const d = Number(qty) * sign;
    total += d;
    if (loc !== UNASSIGNED) locs[loc] = (Number(locs[loc]) || 0) + d;
    if (lot) {
      const row = lots.find((r) => r.loc === loc && r.lot === lot);
      if (row) row.qty = Number(row.qty) + d;
      else lots.push({ loc, lot, qty: d });
    }
  });
  return {
    ...p,
    locations: locs,
    lots: lots.filter((r) => Math.abs(Number(r.qty)) > 1e-9),
    onHand: (Number(p.onHand) || 0) + total,
  };
}
