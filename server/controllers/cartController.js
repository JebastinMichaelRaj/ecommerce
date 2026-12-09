const Cart = require('../models/Cart');
const Product = require('../models/Product');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { round2 } = require('../utils/pricing');

const getOrCreate = async (userId) => (await Cart.findOne({ user: userId })) || new Cart({ user: userId, items: [] });

async function serialize(cart) {
  await cart.populate('items.product', 'name price comparePrice images stock sku category isActive');
  const items = cart.items
    .filter((i) => i.product && i.product.isActive)
    .map((i) => ({ product: i.product, quantity: i.quantity, outOfStock: i.product.stock < 1, exceedsStock: i.quantity > i.product.stock }));
  const subtotal = round2(items.filter((i) => !i.outOfStock).reduce((s, i) => s + i.product.price * i.quantity, 0));
  return { items, subtotal, count: items.reduce((n, i) => n + i.quantity, 0) };
}

const cap = (product, qty) => Math.min(qty, env.maxQtyPerItem, Math.max(product.stock, 1));

exports.get = asyncHandler(async (req, res) => {
  res.json({ cart: await serialize(await getOrCreate(req.user._id)) });
});

exports.add = asyncHandler(async (req, res) => {
  const { productId, quantity } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new ApiError(404, 'Product not found.');
  if (product.stock < 1) throw new ApiError(409, 'Sorry, this item is out of stock.');
  const cart = await getOrCreate(req.user._id);
  const line = cart.items.find((i) => String(i.product) === productId);
  const wanted = (line ? line.quantity : 0) + quantity;
  if (wanted > product.stock) throw new ApiError(409, `Only ${product.stock} left in stock.`);
  if (wanted > env.maxQtyPerItem) throw new ApiError(409, `You can order up to ${env.maxQtyPerItem} of each item.`);
  if (line) line.quantity = wanted;
  else cart.items.push({ product: productId, quantity });
  await cart.save();
  res.status(201).json({ cart: await serialize(cart) });
});

exports.update = asyncHandler(async (req, res) => {
  const cart = await getOrCreate(req.user._id);
  const line = cart.items.find((i) => String(i.product) === req.params.itemId);
  if (!line) throw new ApiError(404, 'That item is not in your cart.');
  const product = await Product.findById(line.product);
  if (!product || !product.isActive) throw new ApiError(404, 'Product no longer available.');
  if (req.body.quantity > product.stock) throw new ApiError(409, `Only ${product.stock} left in stock.`);
  line.quantity = req.body.quantity;
  await cart.save();
  res.json({ cart: await serialize(cart) });
});

exports.remove = asyncHandler(async (req, res) => {
  const cart = await getOrCreate(req.user._id);
  cart.items = cart.items.filter((i) => String(i.product) !== req.params.itemId);
  await cart.save();
  res.json({ cart: await serialize(cart) });
});

exports.clear = asyncHandler(async (req, res) => {
  const cart = await getOrCreate(req.user._id);
  cart.items = [];
  await cart.save();
  res.json({ cart: await serialize(cart) });
});

/** Merges the guest (localStorage) cart into the account cart right after sign-in. */
exports.merge = asyncHandler(async (req, res) => {
  const cart = await getOrCreate(req.user._id);
  const products = await Product.find({ _id: { $in: req.body.items.map((i) => i.productId) }, isActive: true });
  for (const { productId, quantity } of req.body.items) {
    const product = products.find((p) => String(p._id) === productId);
    if (!product || product.stock < 1) continue;
    const line = cart.items.find((i) => String(i.product) === productId);
    if (line) line.quantity = cap(product, Math.max(line.quantity, quantity));
    else cart.items.push({ product: productId, quantity: cap(product, quantity) });
  }
  await cart.save();
  res.json({ cart: await serialize(cart) });
});

exports.getOrCreate = getOrCreate;
