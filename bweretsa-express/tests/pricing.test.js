import test from 'node:test';
import assert from 'node:assert/strict';
import { routeCosts, marketFees, orderFee, breakEven, levelFor, routeTypeFor, shoppingList, roundTo10, waNumber } from '../js/pricing.js';

const fares = {
  bunda_to_mitundu: { cheap: 3000, normal: 4000 }, mitundu_to_bunda: { cheap: 3000, normal: 4000 },
  bunda_to_town: { cheap: 5000, normal: 6000 }, town_to_bunda: { cheap: 5000, normal: 6000 },
  town_to_mitundu: { cheap: 5000, normal: 6000 },
};
const levels = [
  { name: 'New', min_orders: 0, discount_percent: 0 }, { name: 'Regular', min_orders: 3, discount_percent: 5 },
  { name: 'Loyal', min_orders: 6, discount_percent: 10 }, { name: 'Gold', min_orders: 10, discount_percent: 15 },
];
test('route costs at average fares are 7,000 / 11,000 / 14,500', () => {
  assert.deepEqual(routeCosts(fares, 'average'), { route1: 7000, route2: 11000, route3: 14500 });
});
test('route costs at cheap and normal fares', () => {
  assert.deepEqual(routeCosts(fares, 'cheap'), { route1: 6000, route2: 10000, route3: 13000 });
  assert.deepEqual(routeCosts(fares, 'normal'), { route1: 8000, route2: 12000, route3: 16000 });
});
test('market fees equal one one-way fare', () => {
  assert.deepEqual(marketFees(fares, 'average', 0.5), { mitundu: 3500, town: 5500 });
});
test('service fee: Mitundu 3,500, Town 5,500, both 9,000', () => {
  const o = (markets, d = 0) => orderFee({ markets, fares, discountPct: d }).total;
  assert.equal(o(['mitundu']), 3500);
  assert.equal(o(['town']), 5500);
  assert.equal(o(['mitundu', 'town']), 9000);
  assert.equal(o(['waka_waka']), 0);
});
test('Gold customer (15%) on a Mitundu order pays 2,980', () => {
  assert.equal(orderFee({ markets: ['mitundu'], fares, discountPct: 15 }).total, 2980);
});
test('discount applies to the fee only, extra fee is added after', () => {
  assert.equal(orderFee({ markets: ['mitundu'], fares, discountPct: 10, extra: 500 }).total, roundTo10(3500 - 350 + 500));
});
test('break-even is 2, 2 and 3 customers', () => {
  const b = breakEven(fares, 'average', 0.5);
  assert.equal(b.route1, 2); assert.equal(b.route2, 2);
  assert.deepEqual(b.route3, { town: 2, mitundu: 1, total: 3 });
  for (const mode of ['cheap', 'normal']) {
    const x = breakEven(fares, mode, 0.5);
    assert.equal(x.route1, 2); assert.equal(x.route2, 2); assert.equal(x.route3.total, 3);
  }
});
test('loyalty levels', () => {
  assert.deepEqual(levelFor(0, levels), { level: 'New', discount: 0, next: 'Regular', toNext: 3 });
  assert.equal(levelFor(2, levels).discount, 0);
  assert.equal(levelFor(3, levels).level, 'Regular');
  assert.equal(levelFor(6, levels).discount, 10);
  assert.equal(levelFor(12, levels).level, 'Gold');
  assert.equal(levelFor(12, levels).next, null);
  assert.equal(levelFor(1, levels, 20).discount, 20);
});
test('route type', () => {
  assert.equal(routeTypeFor(['mitundu', 'town']), 'route3');
  assert.equal(routeTypeFor(['mitundu']), 'route1');
  assert.equal(routeTypeFor(['town', 'waka_waka']), 'route2');
  assert.equal(routeTypeFor(['waka_waka']), null);
});
test('shopping list adds the same item and unit together', () => {
  const list = shoppingList([
    { items: [{ item_name: 'Onions', unit: 'kg', quantity: 2, market: 'mitundu' }, { item_name: 'Honey', unit: 'bottle', quantity: 1, market: 'town' }] },
    { items: [{ item_name: 'onions ', unit: 'kg', quantity: 3, market: 'mitundu', note: 'small' }] },
  ]);
  assert.equal(list.mitundu.length, 1); assert.equal(list.mitundu[0].qty, 5);
  assert.deepEqual(list.mitundu[0].notes, ['small']); assert.equal(list.town[0].name, 'Honey');
});
test('WhatsApp numbers are turned into international form', () => {
  assert.equal(waNumber('0988609202'), '265988609202');
  assert.equal(waNumber('+265 988 609 202'), '265988609202');
  assert.equal(waNumber('0897470024'), '265897470024');
});
