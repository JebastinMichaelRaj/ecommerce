const router = require('express').Router();
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const s = require('../utils/schemas');

router.post('/register', authLimiter, validate(s.register), c.register);
router.post('/login', authLimiter, validate(s.login), c.login);
router.post('/logout', c.logout);
router.post('/refresh-token', c.refresh);
router.post('/forgot-password', authLimiter, validate(s.forgot), c.forgotPassword);
router.post('/reset-password/:token', authLimiter, validate(s.reset), c.resetPassword);
router.get('/me', protect, c.me);

module.exports = router;
