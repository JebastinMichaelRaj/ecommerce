const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const CARD_FIELDS = '-description -specs';

exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  Object.assign(user, req.body);
  await user.save();
  res.json({ user: user.toSafeJSON() });
});

// ---------- Wishlist ----------
exports.getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate({ path: 'wishlist', match: { isActive: true }, select: CARD_FIELDS });
  res.json({ products: user.wishlist, shareToken: user.wishlistShareToken || null });
});

exports.addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  if (!mongoose.isValidObjectId(productId) || !(await Product.exists({ _id: productId }))) throw new ApiError(404, 'Product not found.');
  await User.updateOne({ _id: req.user._id }, { $addToSet: { wishlist: productId } });
  const user = await User.findById(req.user._id).select('wishlist');
  res.status(201).json({ ids: user.wishlist.map(String) });
});

exports.removeFromWishlist = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: req.params.productId } });
  const user = await User.findById(req.user._id).select('wishlist');
  res.json({ ids: user.wishlist.map(String) });
});

exports.shareWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user.wishlistShareToken) {
    user.wishlistShareToken = crypto.randomBytes(12).toString('hex');
    await user.save({ validateBeforeSave: false });
  }
  res.json({ shareToken: user.wishlistShareToken });
});

exports.stopSharing = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $unset: { wishlistShareToken: 1 } });
  res.json({ message: 'Sharing turned off.' });
});

/** Public: anyone with the link can view (first name only, no other user data). */
exports.getSharedWishlist = asyncHandler(async (req, res) => {
  const user = await User.findOne({ wishlistShareToken: req.params.token }).populate({ path: 'wishlist', match: { isActive: true }, select: CARD_FIELDS });
  if (!user) throw new ApiError(404, 'This wishlist link is no longer active.');
  res.json({ owner: user.firstName, products: user.wishlist });
});
