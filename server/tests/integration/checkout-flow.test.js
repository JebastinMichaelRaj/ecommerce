/**
 * End-to-end API test: auth -> cart -> order -> payment verification -> stock -> cancel.
 * Uses an in-memory MongoDB (downloaded on first run) and a stubbed Razorpay client.
 * Run with: npm run test:integration
 */
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test';
process.env.USE_TRANSACTIONS = 'false'; // standalone in-memory mongod has no replica set
process.env.MONGODB_URI = 'unused';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const razorpay = require('../../config/razorpay');
let refundCalls = 0;
razorpay.getRazorpay = () => ({
  orders: { create: async ({ receipt }) => ({ id: `order_${receipt.replace(/\W/g, '')}` }) },
  payments: { refund: async () => ({ id: `rfnd_${++refundCalls}` }) },
});

const app = require('../../app');
const Product = require('../../models/Product');
const User = require('../../models/User');
const Order = require('../../models/Order');
const Coupon = require('../../models/Coupon');

let mongod;
let agent;
let token;
let product;

const address = { fullName: 'Asha Rao', phone: '9876543210', line1: '12 Lake Road', city: 'Coimbatore', state: 'Tamil Nadu', postalCode: '641001' };
const auth = () => ({ Authorization: `Bearer ${token}` });
const sign = (orderId, paymentId) => crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([Product.init(), User.init(), Order.init()]);
  product = await Product.create({ name: 'Test Skillet', description: 'A heavy cast iron skillet for testing.', price: 1000, category: 'Kitchen', stock: 5, sku: 'T-1', images: [] });
  await Coupon.create({ code: 'TEN', type: 'percent', value: 10 });
  agent = request.agent(app);
});

test.after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

test('rejects NoSQL operator injection on login', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
  assert.equal(res.status, 400);
});

test('register, then refresh-token rotation via httpOnly cookie', async () => {
  const body = { firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com', password: 'Passw0rdX', confirmPassword: 'Passw0rdX' };
  const reg = await agent.post('/api/auth/register').send(body);
  assert.equal(reg.status, 201);
  assert.ok(reg.body.accessToken);
  assert.equal(reg.body.user.password, undefined);
  assert.match(reg.headers['set-cookie'].join(';'), /refreshToken=.*HttpOnly/i);

  const refreshed = await agent.post('/api/auth/refresh-token');
  assert.equal(refreshed.status, 200);
  token = refreshed.body.accessToken;

  const dup = await request(app).post('/api/auth/register').send(body);
  assert.equal(dup.status, 409);
});

test('products list supports search and filters', async () => {
  const res = await request(app).get('/api/products').query({ q: 'skillet', inStock: 'true' });
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 1);
  const typo = await request(app).get('/api/products').query({ q: 'skilet' });
  assert.equal(typo.body.total, 1, 'fuzzy fallback should find a typo');
});

test('non-admins cannot reach admin routes', async () => {
  const res = await request(app).get('/api/admin/analytics').set(auth());
  assert.equal(res.status, 403);
  assert.equal((await request(app).get('/api/admin/analytics')).status, 401);
});

test('cart enforces stock limits', async () => {
  const ok = await request(app).post('/api/cart').set(auth()).send({ productId: String(product._id), quantity: 2 });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.cart.count, 2);
  const tooMany = await request(app).put(`/api/cart/${product._id}`).set(auth()).send({ quantity: 9 });
  assert.equal(tooMany.status, 409);
});

let order;
test('creating an order prices from the DB and does not touch stock yet', async () => {
  const res = await request(app).post('/api/orders').set(auth()).send({ shippingAddress: address, couponCode: 'ten', totalAmount: 1 /* ignored */ });
  assert.equal(res.status, 201);
  order = res.body.order;
  assert.equal(order.itemsTotal, 2000);
  assert.equal(order.discount, 200); // 10% off
  assert.equal(order.totalAmount, 2124); // (2000-200) + 18% GST, free shipping
  assert.equal(res.body.razorpay.amount, 212400);
  assert.equal((await Product.findById(product._id)).stock, 5);
});

test('a forged payment signature is rejected', async () => {
  const res = await request(app).post('/api/orders/verify-payment').set(auth()).send({ razorpay_order_id: order.razorpayOrderId, razorpay_payment_id: 'pay_1', razorpay_signature: 'f'.repeat(64) });
  assert.equal(res.status, 400);
  assert.equal((await Order.findById(order._id)).paymentStatus, 'pending');
});

test('verified payment deducts stock once and clears the cart (idempotent)', async () => {
  const payload = { razorpay_order_id: order.razorpayOrderId, razorpay_payment_id: 'pay_ok', razorpay_signature: sign(order.razorpayOrderId, 'pay_ok') };
  const first = await request(app).post('/api/orders/verify-payment').set(auth()).send(payload);
  assert.equal(first.status, 200);
  assert.equal(first.body.order.paymentStatus, 'paid');
  const again = await request(app).post('/api/orders/verify-payment').set(auth()).send(payload);
  assert.equal(again.status, 200);
  assert.equal((await Product.findById(product._id)).stock, 3, 'stock must only drop once');
  assert.equal((await request(app).get('/api/cart').set(auth())).body.cart.count, 0);
  assert.equal((await Coupon.findOne({ code: 'TEN' })).usedCount, 1);
});

test('webhook validates its signature and is idempotent', async () => {
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_ok', order_id: order.razorpayOrderId } } } });
  const bad = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', 'nope').send(body);
  assert.equal(bad.status, 400);
  const sig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
  const good = await request(app).post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-razorpay-signature', sig).send(body);
  assert.equal(good.status, 200);
  assert.equal((await Product.findById(product._id)).stock, 3);
});

test('customer can cancel within the window: stock restored and refund issued', async () => {
  const res = await request(app).put(`/api/orders/${order._id}/cancel`).set(auth()).send({});
  assert.equal(res.status, 200);
  assert.equal(res.body.order.status, 'Cancelled');
  assert.equal((await Product.findById(product._id)).stock, 5);
  const fresh = await Order.findById(order._id);
  assert.equal(fresh.paymentStatus, 'refunded');
  assert.equal(refundCalls, 1);
});

test('a paid order for sold-out stock is cancelled and refunded automatically', async () => {
  await Product.updateOne({ _id: product._id }, { stock: 1 });
  await request(app).post('/api/cart').set(auth()).send({ productId: String(product._id), quantity: 1 });
  const created = await request(app).post('/api/orders').set(auth()).send({ shippingAddress: address });
  await Product.updateOne({ _id: product._id }, { stock: 0 }); // someone else buys the last one
  const rz = created.body.order.razorpayOrderId;
  const res = await request(app).post('/api/orders/verify-payment').set(auth()).send({ razorpay_order_id: rz, razorpay_payment_id: 'pay_late', razorpay_signature: sign(rz, 'pay_late') });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'REFUNDED');
  assert.equal((await Order.findById(created.body.order._id)).paymentStatus, 'refunded');
  assert.equal((await Product.findById(product._id)).stock, 0, 'stock never goes negative');
});
