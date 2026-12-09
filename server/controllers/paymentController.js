const crypto = require('crypto');
const Order = require('../models/Order');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { finalizePaidOrder } = require('../services/orderService');

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

/** Client-side confirmation after the Razorpay checkout popup succeeds. */
exports.verify = asyncHandler(async (req, res) => {
  const { razorpay_order_id: rzOrderId, razorpay_payment_id: rzPaymentId, razorpay_signature: signature } = req.body || {};
  if (!rzOrderId || !rzPaymentId || !signature) throw new ApiError(400, 'Missing payment details.');
  const order = await Order.findOne({ razorpayOrderId: rzOrderId, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found.');
  if (!safeEqual(hmac(env.razorpayKeySecret, `${rzOrderId}|${rzPaymentId}`), signature)) throw new ApiError(400, 'Payment signature could not be verified.');
  const finalized = await finalizePaidOrder(order._id, rzPaymentId);
  if (finalized.status === 'Cancelled') throw new ApiError(409, 'An item sold out while you were paying. Your order was cancelled and a refund has been started.', { code: 'REFUNDED' });
  res.json({ order: finalized });
});

/** Razorpay -> server. Mounted with express.raw() so the signature is computed over the exact bytes. */
exports.webhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const raw = req.body; // Buffer
  if (!env.razorpayWebhookSecret || !signature || !Buffer.isBuffer(raw)) return res.status(400).json({ message: 'Bad request' });
  if (!safeEqual(hmac(env.razorpayWebhookSecret, raw), signature)) return res.status(400).json({ message: 'Invalid signature' });

  const event = JSON.parse(raw.toString('utf8'));
  const payment = event.payload?.payment?.entity;
  logger.info(`Razorpay webhook: ${event.event} ${payment?.id || ''}`);

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const rzOrderId = payment?.order_id || event.payload?.order?.entity?.id;
    const order = rzOrderId && (await Order.findOne({ razorpayOrderId: rzOrderId }));
    if (order) await finalizePaidOrder(order._id, payment?.id || order.razorpayPaymentId);
  } else if (event.event === 'payment.failed' && payment?.order_id) {
    await Order.updateOne({ razorpayOrderId: payment.order_id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
  }
  res.json({ received: true }); // always 200 once the signature checks out, so Razorpay stops retrying
});
