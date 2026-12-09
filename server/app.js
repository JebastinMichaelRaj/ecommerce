const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const env = require('./config/env');
const logger = require('./utils/logger');
const ApiError = require('./utils/ApiError');
const asyncHandler = require('./utils/asyncHandler');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const payments = require('./controllers/paymentController');

const app = express();
app.set('trust proxy', 1); // Render/Railway/Vercel sit behind a proxy

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const origins = env.clientUrl.split(',').map((s) => s.trim());
app.use(
  cors({
    origin: (origin, cb) => (!origin || origins.includes(origin) ? cb(null, true) : cb(new ApiError(403, 'Origin not allowed.'))),
    credentials: true,
  })
);
app.use(compression());
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev', { stream: logger.stream }));

// Webhook needs the raw body for signature verification, so it is mounted BEFORE express.json().
app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '1mb' }), payments.webhook);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize()); // strips $ and . keys: NoSQL injection protection
app.use('/api', apiLimiter);

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '7d' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));
app.use('/api/admin', require('./routes/admin'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
