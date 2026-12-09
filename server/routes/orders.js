const router = require('express').Router();
const c = require('../controllers/orderController');
const payments = require('../controllers/paymentController');
const coupons = require('../controllers/couponController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const s = require('../utils/schemas');
const { z } = require('zod');

router.use(protect);
router.post('/', validate(s.createOrder), c.create);
router.get('/', c.list);
router.post('/verify-payment', payments.verify);
router.post('/coupon/validate', validate(z.object({ code: z.string().trim().min(1).max(40) })), coupons.validate);
router.post('/quote', validate(z.object({ code: z.string().trim().max(40).optional() })), coupons.quote);
router.get('/:id', c.get);
router.put('/:id/cancel', validate(z.object({ reason: z.string().trim().max(200).optional() })), c.cancel);
router.post('/:id/retry-payment', c.retryPayment);
router.post('/:id/reorder', c.reorder);
router.post('/:id/return', validate(z.object({ reason: z.string().trim().min(5, 'Tell us why you are returning this.').max(500) })), c.requestReturn);

module.exports = router;
