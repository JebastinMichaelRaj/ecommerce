const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest,
    message: { message },
  });

module.exports = {
  apiLimiter: make(15 * 60 * 1000, 600, 'Too many requests. Please slow down.'),
  authLimiter: make(15 * 60 * 1000, 30, 'Too many attempts. Try again in a few minutes.'),
};
