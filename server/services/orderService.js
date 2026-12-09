const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const env = require('../config/env');
const razorpay = require('../config/razorpay');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const email = require('./emailService');

class StockError extends Error {}

const makeOrderNumber = () => `HH-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const isTxUnsupported = (e) => e && (e.code === 20 || /replica set|Transaction numbers/i.test(e.message || ''));

/** Runs fn(session) in a transaction when the deployment supports it, otherwise fn(null). */
async function withOptionalTransaction(fn) {
  if (!env.useTransactions) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (e) {
    if (isTxUnsupported(e)) return fn(null);
    throw e;
  } finally {
    session.endSession();
  }
}

/** Atomic conditional decrement: can never push stock below zero, even under concurrency. */
async function deductStock(order, session) {
  const done = [];
  for (const item of order.items) {
    const res = await Product.updateOne(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity, numSold: item.quantity } },
      { session: session || undefined }
    );
    if (res.modifiedCount !== 1) {
      if (!session) await restoreStock(done); // manual compensation without a transaction
      throw new StockError(`Not enough stock for ${item.name}`);
    }
    done.push(item);
  }
}

async function restoreStock(items, session) {
  for (const item of items) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity, numSold: -item.quantity } }, { session: session || undefined });
  }
}

const pushStatus = (order, status, note) => {
  order.status = status;
  order.statusHistory.push({ status, note, at: new Date() });
};

/**
 * Called after a verified payment (client verify call OR Razorpay webhook).
 * Idempotent: whichever arrives first wins, the other is a no-op.
 */
async function finalizePaidOrder(orderId, paymentId) {
  // Claim the order atomically so concurrent verify + webhook cannot double-process.
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $in: ['pending', 'failed'] } },
    { $set: { paymentStatus: 'paid', razorpayPaymentId: paymentId, paidAt: new Date() } },
    { new: true }
  );
  if (!claimed) return Order.findById(orderId);

  try {
    await withOptionalTransaction((session) => deductStock(claimed, session));
  } catch (err) {
    if (!(err instanceof StockError)) throw err;
    // Customer paid but an item sold out meanwhile: cancel and refund.
    pushStatus(claimed, 'Cancelled', `${err.message}. Refund initiated automatically.`);
    claimed.paymentStatus = 'refund_pending';
    await claimed.save();
    await refundOrder(claimed);
    logger.warn(`Order ${claimed.orderNumber} auto-cancelled: ${err.message}`);
    return claimed;
  }

  claimed.stockDeducted = true;
  claimed.deliveryDate = new Date(Date.now() + env.deliveryDays * 24 * 3600 * 1000);
  claimed.statusHistory.push({ status: 'Processing', note: 'Payment received', at: new Date() });
  await claimed.save();

  await Cart.updateOne({ user: claimed.user }, { $set: { items: [] } });
  if (claimed.coupon && claimed.coupon.code) await Coupon.updateOne({ code: claimed.coupon.code }, { $inc: { usedCount: 1 } });

  const user = await User.findById(claimed.user);
  if (user) email.sendOrderConfirmation(user, claimed);
  return claimed;
}

async function refundOrder(order) {
  if (!order.razorpayPaymentId || !['paid', 'refund_pending'].includes(order.paymentStatus)) return order;
  try {
    const refund = await razorpay.getRazorpay().payments.refund(order.razorpayPaymentId, {
      amount: Math.round(order.totalAmount * 100),
      speed: 'normal',
      notes: { orderNumber: order.orderNumber },
    });
    order.refundId = refund.id;
    order.paymentStatus = 'refunded';
    await order.save();
    const user = await User.findById(order.user);
    if (user) email.sendRefundNotice(user, order);
  } catch (err) {
    // Leave as refund_pending so an admin can retry from the Razorpay dashboard.
    order.paymentStatus = 'refund_pending';
    await order.save();
    logger.error(`Refund failed for ${order.orderNumber}: ${err.message}`);
  }
  return order;
}

/** Shared by customers and admins. Restores stock and refunds paid orders. */
async function cancelOrder(order, { reason, byAdmin = false } = {}) {
  if (order.status === 'Cancelled') throw new ApiError(409, 'This order is already cancelled.');
  if (order.status === 'Delivered') throw new ApiError(409, 'Delivered orders cannot be cancelled. Request a return instead.');
  if (!byAdmin) {
    if (order.status !== 'Processing') throw new ApiError(409, 'This order has already shipped and can no longer be cancelled.');
    const hours = (Date.now() - order.orderedDate.getTime()) / 36e5;
    if (hours > env.cancelWindowHours) throw new ApiError(409, `Orders can only be cancelled within ${env.cancelWindowHours} hours of placing them.`);
  }

  if (order.stockDeducted) {
    await restoreStock(order.items);
    order.stockDeducted = false;
  }
  pushStatus(order, 'Cancelled', reason || (byAdmin ? 'Cancelled by store' : 'Cancelled by customer'));
  if (order.paymentStatus === 'pending') order.paymentStatus = 'failed';
  await order.save();
  if (order.paymentStatus === 'paid') await refundOrder(order);

  const user = await User.findById(order.user);
  if (user) email.sendStatusUpdate(user, order);
  return order;
}

module.exports = { makeOrderNumber, finalizePaidOrder, refundOrder, cancelOrder, restoreStock, pushStatus, withOptionalTransaction, StockError };
