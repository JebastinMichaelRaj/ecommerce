const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 4000 },
    price: { type: Number, required: true, min: 0 },
    comparePrice: { type: Number, min: 0 }, // original price, used to show deals
    category: { type: String, required: true, trim: true },
    brand: { type: String, trim: true },
    colors: [{ type: String, trim: true }],
    sizes: [{ type: String, trim: true }],
    stock: { type: Number, required: true, min: 0, default: 0 },
    images: [String],
    specs: [{ key: String, value: String, _id: false }],
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    numSold: { type: Number, default: 0 },
    tags: [{ type: String, trim: true, lowercase: true }],
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
  },
  { timestamps: true }
);

// Weighted full-text index powers relevance-ranked search.
productSchema.index({ name: 'text', tags: 'text', brand: 'text', category: 'text', description: 'text' }, { weights: { name: 10, tags: 6, brand: 4, category: 3, description: 1 }, name: 'product_text' });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, numSold: -1 });
productSchema.index({ isActive: 1, rating: -1 });
productSchema.index({ isFeatured: 1 });

module.exports = mongoose.model('Product', productSchema);
