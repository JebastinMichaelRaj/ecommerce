const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const addressSchema = new mongoose.Schema(
  { line1: String, line2: String, city: String, state: String, postalCode: String, country: { type: String, default: 'India' } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address.'] },
    password: { type: String, required: true, minlength: 8, select: false },
    firstName: { type: String, required: true, trim: true, maxlength: 50 },
    lastName: { type: String, required: true, trim: true, maxlength: 50 },
    phone: { type: String, trim: true },
    address: addressSchema,
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    profileImage: String,
    emailVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    lastActiveAt: Date,

    // Hashed refresh tokens (rotation + reuse detection). Never returned by the API.
    refreshTokens: { type: [{ tokenHash: String, expiresAt: Date, _id: false }], select: false, default: [] },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },

    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    wishlistShareToken: { type: String, index: true, sparse: true },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hash(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const o = this.toObject();
  delete o.password;
  delete o.refreshTokens;
  delete o.resetPasswordToken;
  delete o.resetPasswordExpires;
  delete o.__v;
  return o;
};

module.exports = mongoose.model('User', userSchema);
