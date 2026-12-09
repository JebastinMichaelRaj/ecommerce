/** Escape user input before placing it in a RegExp (also caps length to avoid ReDoS-style input). */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 60);

function levenshtein(a, b) {
  a = a.toLowerCase();
  b = b.toLowerCase();
  if (a === b) return 0;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** Best (lowest) edit distance between the query and any word, also trying word prefixes. */
function fuzzyScore(query, words) {
  const q = query.toLowerCase();
  let best = Infinity;
  for (const w of words) {
    const d = Math.min(levenshtein(q, w), levenshtein(q, w.slice(0, q.length)));
    if (d < best) best = d;
  }
  return best;
}

const allowedDistance = (q) => (q.length <= 4 ? 1 : q.length <= 8 ? 2 : 3);

module.exports = { escapeRegex, levenshtein, fuzzyScore, allowedDistance };
