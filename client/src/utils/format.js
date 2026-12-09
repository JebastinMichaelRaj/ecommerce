const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrExact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (n) => (Number.isInteger(Number(n)) ? inr.format(n) : inrExact.format(n));
export const moneyExact = (n) => inrExact.format(n);
export const date = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(d).toLocaleDateString('en-IN', opts) : '');
export const discountPct = (p) => (p.comparePrice > p.price ? Math.round((1 - p.price / p.comparePrice) * 100) : 0);
export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') => err?.response?.data?.message || (err?.message === 'Network Error' ? 'Cannot reach the server. Check your connection.' : fallback);
/** Field errors returned by the API as { details: [{ field, message }] } -> { field: message } */
export const fieldErrors = (err) => Object.fromEntries((err?.response?.data?.details || []).map((d) => [d.field, d.message]));
/** Product images may be absolute URLs (seed data) or /uploads paths (admin uploads). */
export const img = (p, i = 0) => p?.images?.[i] || 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#dfe7e4"/><text x="50%" y="50%" fill="#8aa09a" font-family="sans-serif" font-size="28" text-anchor="middle">No image</text></svg>');
