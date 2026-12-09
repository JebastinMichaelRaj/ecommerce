const mongoose = require('mongoose');
const Product = require('../models/Product');
const Review = require('../models/Review');
const Order = require('../models/Order');
const StockAlert = require('../models/StockAlert');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, fuzzyScore, allowedDistance } = require('../utils/search');

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  popular: { numSold: -1, rating: -1, _id: 1 },
  rating: { rating: -1, reviewCount: -1, _id: 1 },
};

const LIST_FIELDS = '-description -specs';

function buildFilter(q) {
  const f = { isActive: true };
  if (q.category) f.category = new RegExp(`^${escapeRegex(q.category)}$`, 'i');
  if (q.brand) f.brand = new RegExp(`^${escapeRegex(q.brand)}$`, 'i');
  if (q.color) f.colors = new RegExp(`^${escapeRegex(q.color)}$`, 'i');
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    f.price = {};
    if (q.minPrice !== undefined) f.price.$gte = q.minPrice;
    if (q.maxPrice !== undefined) f.price.$lte = q.maxPrice;
  }
  if (q.rating) f.rating = { $gte: q.rating };
  if (q.inStock === 'true') f.stock = { $gt: 0 };
  if (q.featured === 'true') f.isFeatured = true;
  if (q.deals === 'true') f.$expr = { $gt: ['$comparePrice', '$price'] };
  if (q.ids) {
    const ids = q.ids.split(',').filter((id) => mongoose.isValidObjectId(id)).slice(0, 24);
    f._id = { $in: ids };
  }
  return f;
}

/** Typo-tolerant fallback used when the text index finds nothing. */
async function fuzzySearch(q, filter, page, limit) {
  const term = q.q.toLowerCase();
  const pool = await Product.find({ ...filter }).select(`${LIST_FIELDS} tags`).limit(500).lean();
  const scored = pool
    .map((p) => {
      const words = `${p.name} ${p.brand || ''} ${p.category} ${(p.tags || []).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      return { p, d: fuzzyScore(term, words) };
    })
    .filter((x) => x.d <= allowedDistance(term))
    .sort((a, b) => a.d - b.d);
  const total = scored.length;
  return { products: scored.slice((page - 1) * limit, page * limit).map((x) => x.p), total };
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = buildFilter(q);
  const skip = (q.page - 1) * q.limit;
  let sortKey = q.sort || (q.q ? 'relevance' : 'newest');
  let products;
  let total;

  if (q.q) {
    const textFilter = { ...filter, $text: { $search: q.q } };
    total = await Product.countDocuments(textFilter);
    if (total > 0) {
      const sort = sortKey === 'relevance' ? { score: { $meta: 'textScore' } } : SORTS[sortKey];
      products = await Product.find(textFilter, { score: { $meta: 'textScore' } }).select(LIST_FIELDS).sort(sort).skip(skip).limit(q.limit).lean();
    } else {
      ({ products, total } = await fuzzySearch(q, filter, q.page, q.limit));
    }
  } else {
    if (sortKey === 'relevance') sortKey = 'newest';
    total = await Product.countDocuments(filter);
    products = await Product.find(filter).select(LIST_FIELDS).sort(SORTS[sortKey]).skip(skip).limit(q.limit).lean();
  }
  res.json({ products, page: q.page, pages: Math.max(Math.ceil(total / q.limit), 1), total });
});

exports.suggest = asyncHandler(async (req, res) => {
  const term = String(req.query.q || '').trim();
  if (term.length < 2) return res.json({ suggestions: [] });
  const rx = new RegExp(escapeRegex(term), 'i');
  let suggestions = await Product.find({ isActive: true, $or: [{ name: rx }, { tags: rx }, { category: rx }] })
    .select('name category price images')
    .sort({ numSold: -1 })
    .limit(6)
    .lean();
  if (!suggestions.length) {
    const { products } = await fuzzySearch({ q: term }, { isActive: true }, 1, 6);
    suggestions = products.map(({ _id, name, category, price, images }) => ({ _id, name, category, price, images }));
  }
  res.json({ suggestions });
});

exports.categories = asyncHandler(async (req, res) => {
  const categories = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 }, image: { $first: { $arrayElemAt: ['$images', 0] } } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, name: '$_id', count: 1, image: 1 } },
  ]);
  const brands = await Product.distinct('brand', { isActive: true, brand: { $ne: null } });
  const colors = await Product.distinct('colors', { isActive: true });
  res.json({ categories, brands: brands.filter(Boolean).sort(), colors: colors.filter(Boolean).sort() });
});

exports.getOne = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Product not found.');
  const product = await Product.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!product) throw new ApiError(404, 'Product not found.');
  res.json({ product });
});

exports.related = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Product not found.');
  const base = await Product.findById(req.params.id).lean();
  if (!base) throw new ApiError(404, 'Product not found.');
  const products = await Product.find({ _id: { $ne: base._id }, isActive: true, $or: [{ category: base.category }, { tags: { $in: base.tags || [] } }] })
    .select(LIST_FIELDS)
    .sort({ rating: -1, numSold: -1 })
    .limit(8)
    .lean();
  res.json({ products });
});

/** Personalised picks from the categories of recently viewed products (ids come from the browser). */
exports.recommendations = asyncHandler(async (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter((id) => mongoose.isValidObjectId(id)).slice(0, 12);
  let products = [];
  if (ids.length) {
    const viewed = await Product.find({ _id: { $in: ids } }).select('category tags').lean();
    const categories = [...new Set(viewed.map((p) => p.category))];
    const tags = [...new Set(viewed.flatMap((p) => p.tags || []))].slice(0, 20);
    products = await Product.find({ _id: { $nin: ids }, isActive: true, stock: { $gt: 0 }, $or: [{ category: { $in: categories } }, { tags: { $in: tags } }] })
      .select(LIST_FIELDS).sort({ rating: -1, numSold: -1 }).limit(8).lean();
  }
  if (products.length < 4) {
    const extra = await Product.find({ _id: { $nin: [...ids, ...products.map((p) => p._id)] }, isActive: true, isFeatured: true }).select(LIST_FIELDS).limit(8 - products.length).lean();
    products = products.concat(extra);
  }
  res.json({ products });
});

exports.notifyWhenBack = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('stock isActive');
  if (!product || !product.isActive) throw new ApiError(404, 'Product not found.');
  if (product.stock > 0) throw new ApiError(409, 'This product is already in stock.');
  await StockAlert.updateOne({ user: req.user._id, product: product._id }, { $setOnInsert: { user: req.user._id, product: product._id } }, { upsert: true });
  res.status(201).json({ message: "We'll email you when it's back." });
});

// ---------- Reviews ----------
exports.listReviews = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = 10;
  const sort = req.query.sort === 'helpful' ? { helpfulCount: -1, createdAt: -1 } : { createdAt: -1 };
  const filter = { product: new mongoose.Types.ObjectId(req.params.id) };
  const [total, reviews, dist] = await Promise.all([
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: filter },
      { $addFields: { helpfulCount: { $size: '$helpfulVotes' } } },
      { $sort: sort },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u', pipeline: [{ $project: { firstName: 1, lastName: 1 } }] } },
      { $addFields: { userName: { $let: { vars: { u: { $arrayElemAt: ['$u', 0] } }, in: { $concat: [{ $ifNull: ['$$u.firstName', 'Customer'] }, ' ', { $substrCP: [{ $ifNull: ['$$u.lastName', ''] }, 0, 1] }, '.'] } } } } },
      { $addFields: { votedByMe: req.user ? { $in: [req.user._id, '$helpfulVotes'] } : false } },
      { $project: { u: 0, helpfulVotes: 0 } },
    ]),
    Review.aggregate([{ $match: filter }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  dist.forEach((d) => { distribution[d._id] = d.n; });
  res.json({ reviews, total, page, pages: Math.max(Math.ceil(total / limit), 1), distribution });
});

exports.createReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('_id');
  if (!product) throw new ApiError(404, 'Product not found.');
  if (await Review.exists({ user: req.user._id, product: product._id })) throw new ApiError(409, 'You have already reviewed this product.');
  const verified = !!(await Order.exists({ user: req.user._id, paymentStatus: 'paid', status: { $ne: 'Cancelled' }, 'items.product': product._id }));
  const review = await Review.create({ ...req.body, user: req.user._id, product: product._id, verified });
  await Review.recalculate(product._id);
  res.status(201).json({ review });
});

exports.toggleHelpful = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.reviewId);
  if (!review) throw new ApiError(404, 'Review not found.');
  if (String(review.user) === String(req.user._id)) throw new ApiError(400, "You can't vote on your own review.");
  const has = review.helpfulVotes.some((u) => String(u) === String(req.user._id));
  await Review.updateOne({ _id: review._id }, has ? { $pull: { helpfulVotes: req.user._id } } : { $addToSet: { helpfulVotes: req.user._id } });
  res.json({ helpful: !has, count: review.helpfulVotes.length + (has ? -1 : 1) });
});
