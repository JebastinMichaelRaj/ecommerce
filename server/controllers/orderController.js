const mongoose = require('mongoose');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Coupon = require('../models/Coupon');
const Product = require('../models/Product');
const env = require('../config/env');
const razorpay = require('../config/razorpay');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { computeTotals, checkCoupon } = require('../utils/pricing');
const svc = require('../services/orderService');

const razorpayPayload = (order) => ({ key: env.razorpayKeyId, orderId: order.razorpayOrderId, amount: Math.round(order.totalAmount * 100), currency: env.currency, name: 'Hearth & Hand', description: `Order ${order.orderNumber}` });

async function findOwnOrder(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Order not found.');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found.');
  return order;
}

/** Resolves a coupon against a subtotal. Throws a 400 with a human reason if unusable. */
async function resolveCoupon(code, subtotal) {
  if (!code) return null;
  const coupon = await Coupon.findOne({ code: code.toUpperCase() });
  const { valid, reason } = checkCoupon(coupon, subtotal);
  if (!valid) throw new ApiError(400, reason, { code: 'COUPON_INVALID' });
  return coupon;
}

/**
 * Creates a pending order from the server-side cart (prices come from the database, never the client)
 * and a matching Razorpay order. Stock is deducted only once payment is verified.
 */
exports.create = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  const lines = (cart?.items || []).filter((i) => i.product && i.product.isActive);
  if (!lines.length) throw new ApiError(400, 'Your cart is empty.');

  const problems = lines.filter((i) => i.product.stock < i.quantity).map((i) => (i.product.stock < 1 ? `${i.product.name} is out of stock` : `Only ${i.product.stock} of ${i.product.name} left`));
  if (problems.length) throw new ApiError(409, problems.join('. ') + '.', { code: 'STOCK' });

  const subtotal = lines.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const coupon = await resolveCoupon(req.body.couponCode, subtotal);
  const totals = computeTotals(subtotal, coupon);

  const order = new Order({
    orderNumber: svc.makeOrderNumber(),
    user: req.user._id,
    items: lines.map((i) => ({ product: i.product._id, name: i.product.name, image: i.product.images?.[0], sku: i.product.sku, price: i.product.price, quantity: i.quantity })),
    ...totals,
    coupon: coupon ? { code: coupon.code, discount: totals.discount } : undefined,
    shippingAddress: req.body.shippingAddress,
    billingAddress: req.body.billingAddress || req.body.shippingAddress,
    statusHistory: [{ status: 'Processing', note: 'Order placed, awaiting payment' }],
  });

  const rz = await razorpay.getRazorpay().orders.create({ amount: Math.round(totals.totalAmount * 100), currency: env.currency, receipt: order.orderNumber, notes: { orderId: String(order._id) } });
  order.razorpayOrderId = rz.id;
  await order.save();
  res.status(201).json({ order, razorpay: razorpayPayload(order) });
});

exports.retryPayment = asyncHandler(async (req, res) => {
  const order = await findOwnOrder(req);
  if (order.paymentStatus === 'paid') throw new ApiError(409, 'This order is already paid.');
  if (order.status === 'Cancelled') throw new ApiError(409, 'This order was cancelled.');
  const stale = await Product.find({ _id: { $in: order.items.map((i) => i.product) } });
  const short = order.items.find((i) => (stale.find((p) => String(p._id) === String(i.product))?.stock ?? 0) < i.quantity);
  if (short) throw new ApiError(409, `${short.name} is no longer available in that quantity.`);
  res.json({ razorpay: razorpayPayload(order), order });
});

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = 10;
  const filter = { user: req.user._id };
  const [total, orders] = await Promise.all([Order.countDocuments(filter), Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)]);
  res.json({ orders, page, pages: Math.max(Math.ceil(total / limit), 1), total });
});

exports.get = asyncHandler(async (req, res) => res.json({ order: await findOwnOrder(req) }));

exports.cancel = asyncHandler(async (req, res) => {
  const order = await findOwnOrder(req);
  await svc.cancelOrder(order, { reason: req.body?.reason });
  res.json({ order });
});

exports.reorder = asyncHandler(async (req, res) => {
  const order = await findOwnOrder(req);
  const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
  const products = await Product.find({ _id: { $in: order.items.map((i) => i.product) }, isActive: true, stock: { $gt: 0 } });
  let added = 0;
  for (const item of order.items) {
    const product = products.find((p) => String(p._id) === String(item.product));
    if (!product) continue;
    const line = cart.items.find((i) => String(i.product) === String(product._id));
    const qty = Math.min(item.quantity + (line ? line.quantity : 0), product.stock, env.maxQtyPerItem);
    if (line) line.quantity = qty;
    else cart.items.push({ product: product._id, quantity: qty });
    added += 1;
  }
  if (!added) throw new ApiError(409, 'None of the items from this order are available right now.');
  await cart.save();
  res.json({ added, skipped: order.items.length - added });
});

exports.requestReturn = asyncHandler(async (req, res) => {
  const order = await findOwnOrder(req);
  if (order.status !== 'Delivered') throw new ApiError(409, 'Only delivered orders can be returned.');
  if (order.returnRequest?.status) throw new ApiError(409, 'A return has already been requested for this order.');
  const deliveredAt = order.statusHistory.filter((h) => h.status === 'Delivered').pop()?.at || order.deliveryDate;
  if (deliveredAt && Date.now() - new Date(deliveredAt).getTime() > env.returnWindowDays * 86400000) throw new ApiError(409, `Returns are accepted within ${env.returnWindowDays} days of delivery.`);
  order.returnRequest = { status: 'Requested', reason: req.body.reason, requestedAt: new Date() };
  await order.save();
  res.status(201).json({ order });
});

exports.resolveCoupon = resolveCoupon;
