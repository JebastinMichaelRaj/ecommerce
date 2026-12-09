const router = require('express').Router();
const c = require('../controllers/productController');
const { protect } = require('../middleware/auth');

router.post('/:reviewId/helpful', protect, c.toggleHelpful);

module.exports = router;
