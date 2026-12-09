process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'a'.repeat(32);
process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
const test = require('node:test');
const assert = require('node:assert/strict');
const t = require('../../utils/tokens');

const user = { _id: '64b0c0ffee0000000000abcd', role: 'user' };

test('access and refresh tokens use separate secrets', () => {
  const access = t.signAccessToken(user);
  const refresh = t.signRefreshToken(user, true);
  assert.equal(t.verifyAccessToken(access).sub, user._id);
  assert.throws(() => t.verifyRefreshToken(access));
  assert.throws(() => t.verifyAccessToken(refresh));
  assert.equal(t.verifyRefreshToken(refresh).rem, true);
});

test('refresh tokens are unique and stored as hashes', () => {
  const a = t.signRefreshToken(user);
  const b = t.signRefreshToken(user);
  assert.notEqual(a, b);
  assert.notEqual(t.sha256(a), a);
  assert.equal(t.sha256(a).length, 64);
});

test('opaque reset tokens hash deterministically', () => {
  const { raw, hash } = t.createOpaqueToken();
  assert.equal(t.sha256(raw), hash);
});
