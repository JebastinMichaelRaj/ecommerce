const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 100 },
    reviewText: { type: String, required: true, trim: true, maxlength: 2000 },
    verified: { type: Boolean, default: false },
    helpfulVotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

reviewSchema.index({ user: 1, product: 1 }, { unique: true });

/** Keeps the denormalised rating on Product in sync. */
reviewSchema.statics.recalculate = async function recalculate(productId) {
  const Product = mongoose.model('Product');
  const [agg] = await this.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId) } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, { rating: agg ? Math.round(agg.avg * 10) / 10 : 0, reviewCount: agg ? agg.count : 0 });
};

module.exports = mongoose.model('Review', reviewSchema);
