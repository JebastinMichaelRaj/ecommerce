const router = require('express').Router();
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');
const { imageUpload, csvUpload } = require('../middleware/upload');
const s = require('../utils/schemas');
const { z } = require('zod');

router.use(protect, adminCheck);

router.get('/analytics', c.analytics);

router.get('/products', c.listProducts);
router.get('/products/low-stock', c.lowStock);
router.get('/products/export', c.exportProducts);
router.post('/products/import', csvUpload.single('file'), c.importProducts);
router.post('/products/images', imageUpload.array('images', 6), c.uploadImages);
router.post('/products', validate(s.productBody), c.createProduct);
router.put('/products/:id', validate(s.productBody.partial()), c.updateProduct);
router.delete('/products/:id', c.deleteProduct);

router.get('/orders', c.listOrders);
router.get('/orders/:id', c.getOrder);
router.put('/orders/:id/status', validate(s.statusUpdate), c.updateOrderStatus);
router.put('/orders/:id/return', validate(z.object({ status: z.enum(['Approved', 'Rejected', 'Completed']), adminNote: z.string().trim().max(300).optional() })), c.updateReturn);

router.get('/users', c.listUsers);
router.get('/users/:id/activity', c.userActivity);
router.put('/users/:id/block', validate(z.object({ blocked: z.boolean() })), c.setBlocked);

router.get('/coupons', c.listCoupons);
router.post('/coupons', validate(s.couponBody), c.createCoupon);
router.put('/coupons/:id', validate(s.couponBody.innerType().partial()), c.updateCoupon);
router.delete('/coupons/:id', c.deleteCoupon);

module.exports = router;
