const router = require('express').Router();
const c = require('../controllers/productController');
const validate = require('../middleware/validate');
const { protect, optionalAuth } = require('../middleware/auth');
const s = require('../utils/schemas');

router.get('/', validate(s.productListQuery, 'query'), c.list);
router.get('/suggest', c.suggest);
router.get('/categories', c.categories);
router.get('/recommendations', c.recommendations);
router.get('/:id', c.getOne);
router.get('/:id/related', c.related);
router.get('/:id/reviews', optionalAuth, c.listReviews);
router.post('/:id/reviews', protect, validate(s.reviewCreate), c.createReview);
router.post('/:id/notify', protect, c.notifyWhenBack);

module.exports = router;
