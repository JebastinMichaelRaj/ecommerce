/* Seeds an admin user, sample products and coupons.  Usage: npm run seed  (add --reset to wipe first) */
const env = require('../config/env');
env.validate();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');

const img = (slug) => [`https://picsum.photos/seed/${slug}-a/900/900`, `https://picsum.photos/seed/${slug}-b/900/900`, `https://picsum.photos/seed/${slug}-c/900/900`];

const P = (sku, name, category, price, comparePrice, stock, brand, tags, description, extra = {}) => ({
  sku, name, category, price, comparePrice, stock, brand, tags, description, images: img(sku.toLowerCase()), isFeatured: false, numSold: Math.floor(Math.random() * 120), ...extra,
});

const products = [
  P('KIT-001', 'Cast Iron Skillet 10"', 'Kitchen', 2499, 2999, 40, 'Forge & Fern', ['cast iron', 'pan', 'cookware'], 'Pre-seasoned skillet that moves from stove to oven to table. Heavy, even heat and a surface that gets better with every meal.', { isFeatured: true, colors: ['Black'], specs: [{ key: 'Diameter', value: '10 inch' }, { key: 'Weight', value: '2.4 kg' }, { key: 'Works on', value: 'Gas, induction, oven' }] }),
  P('KIT-002', 'Hand-Thrown Stoneware Mug Set (4)', 'Kitchen', 1799, 2199, 25, 'Clayworks', ['mug', 'ceramic', 'coffee'], 'Four generous mugs with a satin glaze. Dishwasher and microwave safe.', { colors: ['Sage', 'Sand', 'Slate'] }),
  P('KIT-003', 'Acacia Wood Cutting Board', 'Kitchen', 1299, null, 60, 'Forge & Fern', ['board', 'wood', 'chopping'], 'End-grain acacia board with a juice groove. Gentle on knives.', { specs: [{ key: 'Size', value: '40 x 28 cm' }] }),
  P('KIT-004', 'Stainless Steel Pour-Over Kettle', 'Kitchen', 3299, 3799, 18, 'Brewline', ['kettle', 'coffee', 'gooseneck'], 'Gooseneck spout for a steady pour, with a built-in thermometer.', { isFeatured: true, colors: ['Steel', 'Matte Black'] }),
  P('KIT-005', 'Linen Apron', 'Kitchen', 899, null, 70, 'Weft', ['apron', 'linen', 'cooking'], 'Stonewashed linen with deep pockets and adjustable cross-back straps.', { colors: ['Olive', 'Charcoal', 'Rust'], sizes: ['One size'] }),
  P('KIT-006', 'Glass Storage Jars (set of 6)', 'Kitchen', 1499, 1899, 0, 'Clayworks', ['jar', 'glass', 'pantry'], 'Airtight bamboo lids keep pantry staples fresh.'),
  P('HOM-001', 'Woven Jute Rug 5x7', 'Home', 4999, 5999, 12, 'Weft', ['rug', 'jute', 'living room'], 'Tightly woven natural jute that softens with use.', { isFeatured: true }),
  P('HOM-002', 'Soy Wax Candle: Cedar & Fig', 'Home', 699, null, 90, 'Emberly', ['candle', 'scent', 'gift'], 'A 45-hour hand-poured candle in a reusable amber jar.', { colors: ['Amber'] }),
  P('HOM-003', 'Washed Cotton Throw Blanket', 'Home', 2299, 2799, 33, 'Weft', ['blanket', 'cotton', 'sofa'], 'Lightweight and breathable, with hand-knotted tassels.', { colors: ['Oat', 'Moss', 'Clay'] }),
  P('HOM-004', 'Ceramic Table Lamp', 'Home', 3799, null, 15, 'Emberly', ['lamp', 'lighting', 'ceramic'], 'Reactive-glaze base with a linen shade. Warm light, no glare.', { colors: ['Cream', 'Teal'] }),
  P('HOM-005', 'Bamboo Laundry Hamper', 'Home', 1999, 2399, 22, 'Weft', ['hamper', 'bamboo', 'storage'], 'Foldable frame with a removable cotton liner.'),
  P('HOM-006', 'Terracotta Plant Pots (3)', 'Home', 799, null, 80, 'Clayworks', ['planter', 'pot', 'garden'], 'Breathable terracotta with drainage holes and saucers.', { sizes: ['S', 'M', 'L'] }),
  P('STA-001', 'Refillable Leather Journal', 'Stationery', 1199, null, 45, 'Marginalia', ['journal', 'notebook', 'leather'], 'Full-grain leather cover, 160 pages of 100gsm paper.', { isFeatured: true, colors: ['Tan', 'Brown'] }),
  P('STA-002', 'Brass Fountain Pen', 'Stationery', 2899, 3299, 14, 'Marginalia', ['pen', 'fountain', 'brass'], 'Solid brass body with a smooth steel nib. Converter included.'),
  P('STA-003', 'Desk Planner: Undated', 'Stationery', 599, null, 100, 'Marginalia', ['planner', 'desk', 'organiser'], 'Weekly spreads, goal pages and a pocket for loose notes.'),
  P('STA-004', 'Watercolour Pocket Set', 'Stationery', 1099, 1399, 38, 'Pigment', ['paint', 'watercolour', 'travel'], '24 pans in a tin with a water brush. Fits in a jacket pocket.'),
  P('STA-005', 'Recycled Paper Notebooks (3)', 'Stationery', 449, null, 150, 'Marginalia', ['notebook', 'recycled', 'pack'], 'Stitch-bound A5 notebooks, dotted pages.'),
  P('BAG-001', 'Waxed Canvas Backpack', 'Bags', 4299, 4999, 20, 'Trailhand', ['backpack', 'canvas', 'laptop'], '20L pack with a padded 15" laptop sleeve and water-resistant waxed finish.', { isFeatured: true, colors: ['Olive', 'Navy', 'Tan'] }),
  P('BAG-002', 'Everyday Tote', 'Bags', 1599, null, 55, 'Trailhand', ['tote', 'cotton', 'shopping'], 'Heavyweight organic cotton with an inner zip pocket.', { colors: ['Natural', 'Black'] }),
  P('BAG-003', 'Leather Card Wallet', 'Bags', 1299, 1599, 48, 'Trailhand', ['wallet', 'leather', 'cardholder'], 'Slim vegetable-tanned leather wallet that holds 8 cards.', { colors: ['Tan', 'Black'] }),
  P('WEL-001', 'Cork Yoga Mat', 'Wellness', 2999, 3499, 26, 'Stillpoint', ['yoga', 'mat', 'cork'], 'Natural cork top with a rubber base. Grips better when damp.', { colors: ['Natural'] }),
  P('WEL-002', 'Essential Oil Diffuser', 'Wellness', 1899, null, 30, 'Emberly', ['diffuser', 'aromatherapy', 'oil'], 'Ultrasonic mist with soft light and an auto shut-off.'),
  P('WEL-003', 'Insulated Steel Bottle 750ml', 'Wellness', 1399, 1699, 85, 'Stillpoint', ['bottle', 'steel', 'insulated'], 'Keeps drinks cold for 24 hours or hot for 12.', { colors: ['Forest', 'Sand', 'Black'] }),
  P('WEL-004', 'Herbal Tea Sampler (6 blends)', 'Wellness', 899, null, 3, 'Steep', ['tea', 'herbal', 'gift'], 'Six caffeine-free blends in plastic-free sachets.'),
];

(async () => {
  await connectDB();
  if (process.argv.includes('--reset')) {
    await Promise.all([Product.deleteMany({}), Coupon.deleteMany({}), Review.deleteMany({})]);
    console.log('Cleared products, coupons and reviews.');
  }
  await Promise.all([Product.init(), User.init(), Coupon.init()]);

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@hearthandhand.example').toLowerCase();
  if (!(await User.exists({ email: adminEmail }))) {
    await User.create({ email: adminEmail, password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345', firstName: 'Store', lastName: 'Admin', role: 'admin', emailVerified: true });
    console.log(`Created admin ${adminEmail}`);
  }

  for (const p of products) await Product.updateOne({ sku: p.sku }, { $setOnInsert: p }, { upsert: true });
  console.log(`Seeded ${products.length} products (existing SKUs left untouched).`);

  const coupons = [
    { code: 'WELCOME10', description: '10% off your order', type: 'percent', value: 10, maxDiscount: 500, minOrderAmount: 500 },
    { code: 'FLAT200', description: '₹200 off orders above ₹1,999', type: 'fixed', value: 200, minOrderAmount: 1999 },
  ];
  for (const c of coupons) await Coupon.updateOne({ code: c.code }, { $setOnInsert: c }, { upsert: true });
  console.log('Seeded coupons WELCOME10 and FLAT200.');

  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
