const env = require('../config/env');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** Pure check so it can be unit-tested. Returns { valid, reason }. */
function checkCoupon(coupon, subtotal, now = new Date()) {
  if (!coupon || !coupon.active) return { valid: false, reason: 'This coupon is not valid.' };
  if (coupon.startsAt && now < coupon.startsAt) return { valid: false, reason: 'This coupon is not active yet.' };
  if (coupon.expiresAt && now > coupon.expiresAt) return { valid: false, reason: 'This coupon has expired.' };
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return { valid: false, reason: 'This coupon has been fully redeemed.' };
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    return { valid: false, reason: `Add items worth ₹${round2(coupon.minOrderAmount - subtotal)} more to use this coupon.` };
  }
  return { valid: true };
}

function couponDiscount(coupon, subtotal) {
  let d = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.type === 'percent' && coupon.maxDiscount) d = Math.min(d, coupon.maxDiscount);
  return round2(Math.min(d, subtotal));
}

/** Everything is computed on the server; the client never sends prices. */
function computeTotals(subtotal, coupon) {
  const itemsTotal = round2(subtotal);
  const discount = coupon ? couponDiscount(coupon, itemsTotal) : 0;
  const taxable = Math.max(itemsTotal - discount, 0);
  const shippingFee = taxable === 0 || taxable >= env.freeShippingThreshold ? 0 : env.shippingFee;
  const tax = round2(taxable * env.taxRate);
  const totalAmount = round2(taxable + tax + shippingFee);
  return { itemsTotal, discount, shippingFee, tax, totalAmount };
}

module.exports = { round2, checkCoupon, couponDiscount, computeTotals };
