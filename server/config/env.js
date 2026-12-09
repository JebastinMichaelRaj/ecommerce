require('dotenv').config();

const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');
const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const env = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: num(process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  apiPublicUrl: process.env.API_PUBLIC_URL || `http://localhost:${num(process.env.PORT, 5000)}`,
  mongoUri: process.env.MONGODB_URI,
  useTransactions: bool(process.env.USE_TRANSACTIONS, true),

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTtl: '15m',
  refreshTtl: '1d',
  refreshTtlRemember: '30d',
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  cookieSecure: bool(process.env.COOKIE_SECURE, isProd),

  razorpayKeyId: process.env.RAZORPAY_KEY_ID,
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET,
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  currency: 'INR',

  taxRate: num(process.env.TAX_RATE, 0.18),
  shippingFee: num(process.env.SHIPPING_FEE, 79),
  freeShippingThreshold: num(process.env.FREE_SHIPPING_THRESHOLD, 999),
  cancelWindowHours: num(process.env.CANCEL_WINDOW_HOURS, 24),
  returnWindowDays: num(process.env.RETURN_WINDOW_DAYS, 7),
  deliveryDays: num(process.env.DELIVERY_DAYS, 5),
  maxQtyPerItem: 10,
  lowStockThreshold: 5,

  smtp: {
    host: process.env.SMTP_HOST,
    port: num(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  emailFrom: process.env.EMAIL_FROM || 'Hearth & Hand <no-reply@hearthandhand.example>',
};

env.validate = () => {
  const missing = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  if (isProd && /change-me/.test(`${env.jwtAccessSecret}${env.jwtRefreshSecret}`)) {
    throw new Error('Refusing to start in production with placeholder JWT secrets.');
  }
};

module.exports = env;
