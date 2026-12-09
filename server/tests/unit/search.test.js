const test = require('node:test');
const assert = require('node:assert/strict');
const { levenshtein, fuzzyScore, allowedDistance, escapeRegex } = require('../../utils/search');

test('levenshtein basics', () => {
  assert.equal(levenshtein('kitten', 'sitting'), 3);
  assert.equal(levenshtein('Candle', 'candle'), 0);
});

test('fuzzy search tolerates a typo and a prefix', () => {
  assert.ok(fuzzyScore('skilet', ['cast', 'iron', 'skillet']) <= allowedDistance('skilet'));
  assert.ok(fuzzyScore('backpa', ['waxed', 'canvas', 'backpack']) <= allowedDistance('backpa'));
  assert.ok(fuzzyScore('laptop', ['ceramic', 'mug']) > allowedDistance('laptop'));
});

test('escapeRegex neutralises regex metacharacters', () => {
  const rx = new RegExp(escapeRegex('a.*(b'), 'i');
  assert.ok(rx.test('xa.*(bx'));
  assert.ok(!rx.test('aaab'));
});
