process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert/strict');
const { computeTotals, checkCoupon, couponDiscount, round2 } = require('../../utils/pricing');

const pct = { active: true, type: 'percent', value: 10, usedCount: 0 };

test('round2 rounds half-cents up despite float drift', () => { assert.equal(round2(1.005), 1.01); assert.equal(round2(0.1 + 0.2), 0.3); });

test('totals: below free-shipping threshold adds shipping and 18% GST', () => {
  const t = computeTotals(500, null);
  assert.equal(t.shippingFee, 79);
  assert.equal(t.tax, 90);
  assert.equal(t.totalAmount, 669);
});

test('totals: free shipping at or above threshold', () => assert.equal(computeTotals(1000, null).shippingFee, 0));

test('percent coupon respects maxDiscount cap', () => assert.equal(couponDiscount({ ...pct, value: 50, maxDiscount: 100 }, 1000), 100));

test('fixed coupon never exceeds the subtotal', () => assert.equal(couponDiscount({ active: true, type: 'fixed', value: 500 }, 300), 300));

test('discount is applied before tax', () => {
  const t = computeTotals(2000, pct); // discount 200 -> taxable 1800 -> tax 324
  assert.equal(t.discount, 200);
  assert.equal(t.tax, 324);
  assert.equal(t.totalAmount, 2124);
});

test('coupon checks: inactive, expired, exhausted, minimum', () => {
  const now = new Date('2026-01-10');
  assert.equal(checkCoupon({ ...pct, active: false }, 1000, now).valid, false);
  assert.equal(checkCoupon({ ...pct, expiresAt: new Date('2026-01-01') }, 1000, now).valid, false);
  assert.equal(checkCoupon({ ...pct, usageLimit: 5, usedCount: 5 }, 1000, now).valid, false);
  const min = checkCoupon({ ...pct, minOrderAmount: 1500 }, 1000, now);
  assert.equal(min.valid, false);
  assert.match(min.reason, /500/);
  assert.equal(checkCoupon(pct, 1000, now).valid, true);
  assert.equal(checkCoupon(null, 1000, now).valid, false);
});
