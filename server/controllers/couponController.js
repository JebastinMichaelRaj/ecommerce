const Cart = require('../models/Cart');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { computeTotals } = require('../utils/pricing');
const { resolveCoupon } = require('./orderController');

/** Preview a coupon against the signed-in user's cart without creating anything. */
exports.validate = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product', 'price isActive stock');
  const subtotal = (cart?.items || []).filter((i) => i.product?.isActive).reduce((s, i) => s + i.product.price * i.quantity, 0);
  if (!subtotal) throw new ApiError(400, 'Add something to your cart first.');
  const coupon = await resolveCoupon(req.body.code, subtotal);
  res.json({ code: coupon.code, description: coupon.description, totals: computeTotals(subtotal, coupon) });
});

/** Totals preview for the checkout summary (with or without a coupon). */
exports.quote = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product', 'price isActive');
  const subtotal = (cart?.items || []).filter((i) => i.product?.isActive).reduce((s, i) => s + i.product.price * i.quantity, 0);
  const coupon = req.body.code ? await resolveCoupon(req.body.code, subtotal) : null;
  res.json({ code: coupon?.code || null, totals: computeTotals(subtotal, coupon) });
});
