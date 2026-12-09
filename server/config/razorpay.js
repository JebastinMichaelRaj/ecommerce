const Razorpay = require('razorpay');
const env = require('./env');
const ApiError = require('../utils/ApiError');

let client;

/** Lazily creates the Razorpay client. Tests replace this function with a stub. */
function getRazorpay() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new ApiError(503, 'Payments are not configured on this server.');
  }
  if (!client) client = new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });
  return client;
}

module.exports = { getRazorpay };
