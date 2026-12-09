const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const email = require('../services/emailService');
const t = require('../utils/tokens');

const MAX_SESSIONS = 5;

async function issueSession(res, user, remember) {
  const refreshToken = t.signRefreshToken(user, remember);
  const entry = { tokenHash: t.sha256(refreshToken), expiresAt: t.refreshExpiry(refreshToken) };
  const now = new Date();
  // Drop expired sessions and cap the number of concurrent devices.
  const live = (user.refreshTokens || []).filter((r) => r.expiresAt > now).slice(-(MAX_SESSIONS - 1));
  await User.updateOne({ _id: user._id }, { $set: { refreshTokens: [...live, entry], lastActiveAt: now } });
  res.cookie('refreshToken', refreshToken, t.refreshCookieOptions(remember));
  return t.signAccessToken(user);
}

exports.register = asyncHandler(async (req, res) => {
  const { confirmPassword, ...data } = req.body;
  if (await User.exists({ email: data.email })) throw new ApiError(409, 'An account with this email already exists.');
  const user = await User.create(data);
  const accessToken = await issueSession(res, user, false);
  res.status(201).json({ user: user.toSafeJSON(), accessToken });
});

exports.login = asyncHandler(async (req, res) => {
  const { email: addr, password, rememberMe } = req.body;
  const user = await User.findOne({ email: addr }).select('+password +refreshTokens');
  // Same message for unknown email and wrong password to avoid account enumeration.
  if (!user || !(await user.comparePassword(password))) throw new ApiError(401, 'Incorrect email or password.');
  if (user.isBlocked) throw new ApiError(403, 'This account has been blocked. Contact support.');
  const accessToken = await issueSession(res, user, !!rememberMe);
  res.json({ user: user.toSafeJSON(), accessToken });
});

exports.refresh = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) throw new ApiError(401, 'No session.', { code: 'NO_REFRESH' });
  let payload;
  try {
    payload = t.verifyRefreshToken(token);
  } catch {
    res.clearCookie('refreshToken', t.refreshCookieOptions(false));
    throw new ApiError(401, 'Session expired. Please sign in again.', { code: 'NO_REFRESH' });
  }
  const user = await User.findById(payload.sub).select('+refreshTokens');
  if (!user || user.isBlocked) throw new ApiError(401, 'Session invalid.', { code: 'NO_REFRESH' });

  const hash = t.sha256(token);
  const known = user.refreshTokens.some((r) => r.tokenHash === hash);
  if (!known) {
    // A valid but already-rotated token was replayed: assume theft and sign out everywhere.
    await User.updateOne({ _id: user._id }, { $set: { refreshTokens: [] } });
    res.clearCookie('refreshToken', t.refreshCookieOptions(false));
    throw new ApiError(401, 'Session invalid. Please sign in again.', { code: 'NO_REFRESH' });
  }
  user.refreshTokens = user.refreshTokens.filter((r) => r.tokenHash !== hash); // rotate
  const accessToken = await issueSession(res, user, payload.rem);
  res.json({ user: user.toSafeJSON(), accessToken });
});

exports.logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    try {
      const { sub } = t.verifyRefreshToken(token);
      await User.updateOne({ _id: sub }, { $pull: { refreshTokens: { tokenHash: t.sha256(token) } } });
    } catch {
      /* token already invalid, nothing to revoke */
    }
  }
  res.clearCookie('refreshToken', t.refreshCookieOptions(false));
  res.json({ message: 'Signed out.' });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && !user.isBlocked) {
    const { raw, hash } = t.createOpaqueToken();
    user.resetPasswordToken = hash;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    const link = `${env.clientUrl.split(',')[0].trim()}/reset-password/${raw}`;
    await email.sendPasswordReset(user, link);
  }
  // Always the same response so the endpoint cannot be used to discover registered emails.
  res.json({ message: 'If that email is registered, a reset link is on its way.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetPasswordToken: t.sha256(req.params.token), resetPasswordExpires: { $gt: new Date() } }).select('+resetPasswordToken +resetPasswordExpires +refreshTokens');
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired.');
  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  user.refreshTokens = []; // sign out every device
  await user.save();
  res.clearCookie('refreshToken', t.refreshCookieOptions(false));
  res.json({ message: 'Password updated. You can sign in now.' });
});

exports.me = asyncHandler(async (req, res) => res.json({ user: req.user.toSafeJSON() }));
