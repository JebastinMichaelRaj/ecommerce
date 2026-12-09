const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/tokens');

async function loadUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = verifyAccessToken(header.slice(7));
  } catch (e) {
    if (e.name === 'TokenExpiredError') throw new ApiError(401, 'Session expired.', { code: 'TOKEN_EXPIRED' });
    throw new ApiError(401, 'Invalid token.', { code: 'INVALID_TOKEN' });
  }
  const user = await User.findById(payload.sub).select('-password -refreshTokens');
  if (!user) throw new ApiError(401, 'Account no longer exists.', { code: 'INVALID_TOKEN' });
  if (user.isBlocked) throw new ApiError(403, 'This account has been blocked. Contact support.', { code: 'BLOCKED' });
  return user;
}

/** Requires a valid access token. */
const protect = asyncHandler(async (req, res, next) => {
  const user = await loadUser(req);
  if (!user) throw new ApiError(401, 'Please sign in to continue.', { code: 'UNAUTHENTICATED' });
  req.user = user;
  next();
});

/** Attaches req.user when a valid token is present but never rejects anonymous requests. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  req.user = (await loadUser(req)) || undefined;
  next();
});

module.exports = { protect, optionalAuth };
