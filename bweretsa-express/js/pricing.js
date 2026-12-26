// Pure pricing rules for Bweretsa Express. No browser or database needed,
// so they can be tested on their own (see tests/pricing.test.js).
// The database repeats the same rules in schema.sql, and the database result is the one that counts.

export const LEG_KEYS = ['bunda_to_mitundu', 'mitundu_to_bunda', 'bunda_to_town', 'town_to_bunda', 'town_to_mitundu'];

/** fares = { leg: {cheap, normal} }, mode = 'cheap' | 'normal' | 'average' */
export function fare(fares, leg, mode = 'average') {
  const f = fares[leg];
  if (!f) return 0;
  if (mode === 'cheap') return Number(f.cheap);
  if (mode === 'normal') return Number(f.normal);
  return (Number(f.cheap) + Number(f.normal)) / 2;
}
export function routeCosts(fares, mode = 'average') {
  const g = (l) => fare(fares, l, mode);
  return {
    route1: g('bunda_to_mitundu') + g('mitundu_to_bunda'),
    route2: g('bunda_to_town') + g('town_to_bunda'),
    route3: g('bunda_to_town') + g('town_to_mitundu') + g('mitundu_to_bunda'),
  };
}
/** Fee paid by one customer, per market: share x round trip of that market. */
export function marketFees(fares, mode = 'average', share = 0.5) {
  const r = routeCosts(fares, mode);
  return { mitundu: share * r.route1, town: share * r.route2 };
}
export function baseFee(markets, fares, mode = 'average', share = 0.5) {
  const f = marketFees(fares, mode, share);
  return (markets.includes('mitundu') ? f.mitundu : 0) + (markets.includes('town') ? f.town : 0);
}
export const roundTo10 = (x) => Math.round(x / 10) * 10;
/** Total service fee after loyalty discount, rounded to the nearest MWK 10. */
export function orderFee({ markets, fares, mode = 'average', share = 0.5, discountPct = 0, extra = 0 }) {
  const base = baseFee(markets, fares, mode, share);
  const discount = Math.round((base * discountPct) / 100);
  const total = Math.max(0, roundTo10(base - discount + extra));
  return { base, discount, total };
}
export function routeTypeFor(markets) {
  const m = markets.includes('mitundu'), t = markets.includes('town');
  return m && t ? 'route3' : m ? 'route1' : t ? 'route2' : null;
}
export const ROUTE_NAMES = {
  route1: 'Route 1: Mitundu only',
  route2: 'Route 2: Town only',
  route3: 'Route 3: Full Saturday (Town, Mitundu, Bunda)',
};
/** Customers needed to cover the transport of each route. */
export function breakEven(fares, mode = 'average', share = 0.5) {
  const g = (l) => fare(fares, l, mode);
  const f = marketFees(fares, mode, share);
  const r = routeCosts(fares, mode);
  const up = (x) => Math.ceil(x - 1e-9);
  const town = up((g('bunda_to_town') + g('town_to_mitundu')) / f.town);
  const mitundu = up(g('mitundu_to_bunda') / f.mitundu);
  return { route1: up(r.route1 / f.mitundu), route2: up(r.route2 / f.town), route3: { town, mitundu, total: town + mitundu } };
}
/** Pick the loyalty level for a number of completed orders. levels = [{name,min_orders,discount_percent}] */
export function levelFor(count, levels, override = null) {
  const sorted = [...levels].sort((a, b) => a.min_orders - b.min_orders);
  let cur = sorted[0] || { name: 'New', min_orders: 0, discount_percent: 0 };
  for (const l of sorted) if (l.min_orders <= count) cur = l;
  const next = sorted.find((l) => l.min_orders > count) || null;
  return {
    level: cur.name,
    discount: override !== null && override !== undefined ? Number(override) : Number(cur.discount_percent),
    next: next ? next.name : null,
    toNext: next ? next.min_orders - count : null,
  };
}
/** Group order items into one shopping list per market, adding the same item and unit together. */
export function shoppingList(orders) {
  const out = {};
  for (const o of orders) {
    for (const it of o.items || []) {
      const mk = it.market || 'other';
      const key = `${String(it.item_name).trim().toLowerCase()}|${it.unit}`;
      out[mk] = out[mk] || {};
      if (!out[mk][key]) out[mk][key] = { name: String(it.item_name).trim(), unit: it.unit, qty: 0, notes: [] };
      out[mk][key].qty += Number(it.quantity) || 0;
      if (it.note) out[mk][key].notes.push(it.note);
    }
  }
  return Object.fromEntries(Object.entries(out).map(([mk, v]) => [mk, Object.values(v).sort((a, b) => a.name.localeCompare(b.name))]));
}
/** Normalise a Malawian phone number for a WhatsApp link: 0988609202 -> 265988609202 */
export function waNumber(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '265' + d.slice(1);
  return d;
}
