const test = require('node:test');
const assert = require('node:assert/strict');
const s = require('../../utils/schemas');

const base = { firstName: 'Asha', lastName: 'Rao', email: 'ASHA@Example.com', password: 'Passw0rdX', confirmPassword: 'Passw0rdX' };

test('register normalises email and accepts a strong password', () => {
  const r = s.register.safeParse(base);
  assert.equal(r.success, true);
  assert.equal(r.data.email, 'asha@example.com');
});

test('register rejects weak or mismatched passwords', () => {
  assert.equal(s.register.safeParse({ ...base, password: 'password', confirmPassword: 'password' }).success, false);
  assert.equal(s.register.safeParse({ ...base, confirmPassword: 'Different1' }).success, false);
});

test('order address validates phone and PIN', () => {
  const ok = { fullName: 'Asha Rao', phone: '9876543210', line1: '12 Lake Road', city: 'Coimbatore', state: 'Tamil Nadu', postalCode: '641001' };
  assert.equal(s.address.safeParse(ok).success, true);
  assert.equal(s.address.safeParse({ ...ok, phone: 'abc' }).success, false);
  assert.equal(s.address.safeParse({ ...ok, postalCode: '1' }).success, false);
});

test('cart quantities are bounded', () => {
  assert.equal(s.cartAdd.safeParse({ productId: 'a'.repeat(24), quantity: 11 }).success, false);
  assert.equal(s.cartAdd.safeParse({ productId: 'not-an-id', quantity: 1 }).success, false);
});

test('percent coupons cannot exceed 100', () => {
  assert.equal(s.couponBody.safeParse({ code: 'BIG', type: 'percent', value: 150 }).success, false);
  assert.equal(s.couponBody.safeParse({ code: 'OK10', type: 'percent', value: 10 }).success, true);
});
