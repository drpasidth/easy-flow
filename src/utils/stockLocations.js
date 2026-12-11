// Stock by location.
// product.onHand is the total. product.locations is { [locationCode]: qty }.
// Any part of onHand not held in a listed location is "Unassigned" (code '').

export const UNASSIGNED = '';

export const locationMap = (p) => (p && p.locations && typeof p.locations === 'object' ? p.locations : {});

export const unassignedQty = (p) => {
  const held = Object.values(locationMap(p)).reduce((s, v) => s + (Number(v) || 0), 0);
  return Math.max(0, (Number(p.onHand) || 0) - held);
};

export const locationOnHand = (p, loc) =>
  loc === UNASSIGNED ? unassignedQty(p) : (Number(locationMap(p)[loc]) || 0);

// Works out where an issue of `qty` comes from.
// With a location: takes only from that location (null if not enough there).
// Without: takes from the locations with most stock first, then unassigned stock.
export function allocateIssue(p, qty, loc) {
  if (loc !== undefined && loc !== null) {
    return locationOnHand(p, loc) >= qty ? [{ loc, qty }] : null;
  }
  const sources = Object.keys(locationMap(p))
    .map((code) => ({ loc: code, avail: locationOnHand(p, code) }))
    .filter((s) => s.avail > 0)
    .sort((a, b) => b.avail - a.avail);
  sources.push({ loc: UNASSIGNED, avail: unassignedQty(p) });
  let rest = qty;
  const out = [];
  for (const s of sources) {
    if (rest <= 0) break;
    const take = Math.min(s.avail, rest);
    if (take > 0) { out.push({ loc: s.loc, qty: take }); rest -= take; }
  }
  return rest > 0 ? null : out;
}

// Moves `qty` from one location to another. Total on hand does not change.
export function transferStock(p, qty, from, to) {
  const locs = { ...locationMap(p) };
  if (from !== UNASSIGNED) locs[from] = (Number(locs[from]) || 0) - qty;
  if (to !== UNASSIGNED) locs[to] = (Number(locs[to]) || 0) + qty;
  return { ...p, locations: locs };
}

// Applies an allocation to a product. sign: +1 receive, -1 issue.
export function applyAllocation(p, allocations, sign) {
  const locs = { ...locationMap(p) };
  let total = 0;
  allocations.forEach(({ loc, qty }) => {
    total += qty * sign;
    if (loc !== UNASSIGNED) locs[loc] = (Number(locs[loc]) || 0) + qty * sign;
  });
  return { ...p, locations: locs, onHand: (Number(p.onHand) || 0) + total };
}
