const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtAccessSecret, { expiresIn: env.accessTtl });
}

function signRefreshToken(user, remember = false) {
  return jwt.sign({ sub: String(user._id), jti: crypto.randomUUID(), rem: !!remember }, env.jwtRefreshSecret, {
    expiresIn: remember ? env.refreshTtlRemember : env.refreshTtl,
  });
}

const verifyAccessToken = (t) => jwt.verify(t, env.jwtAccessSecret);
const verifyRefreshToken = (t) => jwt.verify(t, env.jwtRefreshSecret);

const refreshExpiry = (token) => new Date(jwt.decode(token).exp * 1000);

function refreshCookieOptions(remember) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/api/auth',
    ...(remember ? { maxAge: 30 * 24 * 3600 * 1000 } : {}), // session cookie when "remember me" is off
  };
}

/** Random token for emails: raw goes to the user, only the hash is stored. */
function createOpaqueToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: sha256(raw) };
}

module.exports = {
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  refreshExpiry,
  refreshCookieOptions,
  createOpaqueToken,
};
