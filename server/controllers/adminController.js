const mongoose = require('mongoose');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const StockAlert = require('../models/StockAlert');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const email = require('../services/emailService');
const svc = require('../services/orderService');
const { escapeRegex } = require('../utils/search');
const { productBody } = require('../utils/schemas');

const paginate = (req, def = 20) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || def, 100);
  return { page, limit, skip: (page - 1) * limit };
};
const idOr404 = (id, what) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, `${what} not found.`);
};

// ---------- Products ----------
async function notifyBackInStock(product) {
  const alerts = await StockAlert.find({ product: product._id }).populate('user', 'email firstName');
  await Promise.all(alerts.filter((a) => a.user).map((a) => email.sendBackInStock(a.user, product)));
  await StockAlert.deleteMany({ product: product._id });
}

exports.listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req);
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { category: rx }];
  }
  if (req.query.lowStock === 'true') filter.stock = { $lte: env.lowStockThreshold };
  const [total, products] = await Promise.all([Product.countDocuments(filter), Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()]);
  res.json({ products, page, pages: Math.max(Math.ceil(total / limit), 1), total });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  res.status(201).json({ product });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Product');
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found.');
  const wasOut = product.stock < 1;
  product.set(req.body);
  await product.save();
  if (wasOut && product.stock > 0) notifyBackInStock(product).catch((e) => logger.error(e.message));
  res.json({ product });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Product');
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found.');
  res.json({ message: 'Product deleted.' });
});

exports.lowStock = asyncHandler(async (req, res) => {
  const products = await Product.find({ stock: { $lte: env.lowStockThreshold }, isActive: true }).select('name sku stock images').sort({ stock: 1 }).limit(50).lean();
  res.json({ products, threshold: env.lowStockThreshold });
});

exports.uploadImages = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, 'Choose at least one image.');
  res.status(201).json({ urls: req.files.map((f) => `/uploads/${f.filename}`) });
});

const CSV_COLUMNS = ['sku', 'name', 'description', 'price', 'comparePrice', 'category', 'brand', 'stock', 'colors', 'sizes', 'tags', 'images', 'isFeatured', 'isActive'];
const list = (s) => String(s || '').split('|').map((x) => x.trim()).filter(Boolean);

exports.exportProducts = asyncHandler(async (req, res) => {
  const products = await Product.find().sort({ sku: 1 }).lean();
  const rows = products.map((p) => ({ ...p, colors: (p.colors || []).join('|'), sizes: (p.sizes || []).join('|'), tags: (p.tags || []).join('|'), images: (p.images || []).join('|') }));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
  res.send(stringify(rows, { header: true, columns: CSV_COLUMNS }));
});

/** Upserts by SKU. Rows that fail validation are reported, valid rows still import. */
exports.importProducts = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Upload a CSV file.');
  let records;
  try {
    records = parse(req.file.buffer.toString('utf8'), { columns: true, skip_empty_lines: true, trim: true, bom: true });
  } catch (e) {
    throw new ApiError(400, `Could not read the CSV: ${e.message}`);
  }
  if (records.length > 1000) throw new ApiError(400, 'Import up to 1,000 rows at a time.');
  const ops = [];
  const errors = [];
  records.forEach((r, i) => {
    const parsed = productBody.safeParse({
      ...r,
      comparePrice: r.comparePrice === '' ? undefined : r.comparePrice,
      colors: list(r.colors), sizes: list(r.sizes), tags: list(r.tags), images: list(r.images),
      isFeatured: String(r.isFeatured).toLowerCase() === 'true',
      isActive: r.isActive === '' ? true : String(r.isActive).toLowerCase() !== 'false',
    });
    if (!parsed.success) return errors.push({ row: i + 2, message: parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') });
    const sku = parsed.data.sku.toUpperCase();
    ops.push({ updateOne: { filter: { sku }, update: { $set: { ...parsed.data, sku } }, upsert: true } });
  });
  let result = { upsertedCount: 0, modifiedCount: 0 };
  if (ops.length) result = await Product.bulkWrite(ops, { ordered: false });
  res.json({ imported: ops.length, created: result.upsertedCount, updated: result.modifiedCount, errors });
});

// ---------- Orders ----------
exports.listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.returns === 'true') filter['returnRequest.status'] = { $exists: true };
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    const users = await User.find({ $or: [{ email: rx }, { firstName: rx }, { lastName: rx }] }).select('_id').limit(50);
    filter.$or = [{ orderNumber: rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  const [total, orders] = await Promise.all([Order.countDocuments(filter), Order.find(filter).populate('user', 'firstName lastName email phone').sort({ createdAt: -1 }).skip(skip).limit(limit)]);
  res.json({ orders, page, pages: Math.max(Math.ceil(total / limit), 1), total });
});

exports.getOrder = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Order');
  const order = await Order.findById(req.params.id).populate('user', 'firstName lastName email phone');
  if (!order) throw new ApiError(404, 'Order not found.');
  res.json({ order });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Order');
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found.');
  const { status, trackingNumber, note } = req.body;

  if (status === 'Cancelled') {
    await svc.cancelOrder(order, { reason: note, byAdmin: true });
    return res.json({ order });
  }
  if (order.status === 'Cancelled') throw new ApiError(409, 'Cancelled orders cannot be reopened.');
  if (order.paymentStatus !== 'paid') throw new ApiError(409, 'This order has not been paid yet.');
  const flow = ['Processing', 'Shipped', 'Delivered'];
  if (flow.indexOf(status) < flow.indexOf(order.status)) throw new ApiError(409, `Cannot move an order back from ${order.status} to ${status}.`);
  if (status === 'Shipped' && !(trackingNumber || order.trackingNumber)) throw new ApiError(400, 'Add a tracking number before marking as shipped.');

  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (status !== order.status) {
    svc.pushStatus(order, status, note);
    if (status === 'Delivered') order.deliveryDate = new Date();
  }
  await order.save();
  const user = await User.findById(order.user);
  if (user && status !== 'Processing') email.sendStatusUpdate(user, order);
  res.json({ order });
});

exports.updateReturn = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Order');
  const order = await Order.findById(req.params.id);
  if (!order?.returnRequest?.status) throw new ApiError(404, 'No return request on this order.');
  const { status, adminNote } = req.body;
  if (!['Approved', 'Rejected', 'Completed'].includes(status)) throw new ApiError(400, 'Invalid return status.');
  order.returnRequest.status = status;
  order.returnRequest.adminNote = adminNote;
  await order.save();
  if (status === 'Completed') {
    await svc.restoreStock(order.items);
    await svc.refundOrder(order);
  }
  res.json({ order });
});

// ---------- Users ----------
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req);
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ email: rx }, { firstName: rx }, { lastName: rx }];
  }
  const [total, users] = await Promise.all([User.countDocuments(filter), User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()]);
  res.json({ users: users.map(({ password, refreshTokens, resetPasswordToken, resetPasswordExpires, ...u }) => u), page, pages: Math.max(Math.ceil(total / limit), 1), total });
});

exports.setBlocked = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'User');
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, "You can't block your own account.");
  const user = await User.findById(req.params.id).select('+refreshTokens');
  if (!user) throw new ApiError(404, 'User not found.');
  user.isBlocked = !!req.body.blocked;
  if (user.isBlocked) user.refreshTokens = []; // end their sessions
  await user.save({ validateBeforeSave: false });
  res.json({ user: user.toSafeJSON() });
});

exports.userActivity = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'User');
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  const [stats] = await Order.aggregate([
    { $match: { user: user._id, paymentStatus: 'paid', status: { $ne: 'Cancelled' } } },
    { $group: { _id: null, orders: { $sum: 1 }, spent: { $sum: '$totalAmount' } } },
  ]);
  const recentOrders = await Order.find({ user: user._id }).sort({ createdAt: -1 }).limit(5).select('orderNumber status totalAmount paymentStatus createdAt');
  res.json({ user: user.toSafeJSON(), orders: stats?.orders || 0, totalSpent: stats?.spent || 0, recentOrders });
});

// ---------- Analytics ----------
const FORMATS = { daily: '%Y-%m-%d', weekly: '%G-W%V', monthly: '%Y-%m' };

exports.analytics = asyncHandler(async (req, res) => {
  const period = FORMATS[req.query.period] ? req.query.period : 'daily';
  const fmt = FORMATS[period];
  const lookbackDays = { daily: 30, weekly: 12 * 7, monthly: 365 }[period];
  const since = new Date(Date.now() - lookbackDays * 86400000);
  const sold = { paymentStatus: 'paid', status: { $ne: 'Cancelled' } };

  const [totals] = await Order.aggregate([{ $match: sold }, { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } }]);
  const [users, products, pendingOrders, returnsOpen, lowStock] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Product.countDocuments(),
    Order.countDocuments({ ...sold, status: 'Processing' }),
    Order.countDocuments({ 'returnRequest.status': 'Requested' }),
    Product.countDocuments({ stock: { $lte: env.lowStockThreshold }, isActive: true }),
  ]);
  const ordersSeries = await Order.aggregate([
    { $match: { ...sold, paidAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: fmt, date: '$paidAt' } }, orders: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, label: '$_id', orders: 1, revenue: { $round: ['$revenue', 2] } } },
  ]);
  const topProducts = await Order.aggregate([
    { $match: sold },
    { $unwind: '$items' },
    { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
    { $sort: { units: -1 } },
    { $limit: 5 },
    { $project: { _id: 0, id: '$_id', name: 1, units: 1, revenue: { $round: ['$revenue', 2] } } },
  ]);
  const customerGrowth = await User.aggregate([
    { $match: { role: 'user' } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, joined: { $sum: 1 } } },
    { $sort: { _id: 1 } },
    { $limit: 24 },
    { $project: { _id: 0, label: '$_id', joined: 1 } },
  ]);
  let running = 0;
  const growth = customerGrowth.map((g) => ({ ...g, total: (running += g.joined) }));

  res.json({
    period,
    summary: { revenue: Math.round((totals?.revenue || 0) * 100) / 100, orders: totals?.orders || 0, customers: users, products, pendingOrders, returnsOpen, lowStock },
    ordersSeries,
    topProducts,
    customerGrowth: growth,
  });
});

// ---------- Coupons ----------
exports.listCoupons = asyncHandler(async (req, res) => res.json({ coupons: await Coupon.find().sort({ createdAt: -1 }) }));
exports.createCoupon = asyncHandler(async (req, res) => res.status(201).json({ coupon: await Coupon.create(req.body) }));
exports.updateCoupon = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Coupon');
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new ApiError(404, 'Coupon not found.');
  res.json({ coupon });
});
exports.deleteCoupon = asyncHandler(async (req, res) => {
  idOr404(req.params.id, 'Coupon');
  await Coupon.findByIdAndDelete(req.params.id);
  res.json({ message: 'Coupon deleted.' });
});
