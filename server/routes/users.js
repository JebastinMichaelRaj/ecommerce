const router = require('express').Router();
const c = require('../controllers/userController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const s = require('../utils/schemas');
const { z } = require('zod');

router.get('/wishlist/shared/:token', c.getSharedWishlist); // public
router.use(protect);
router.put('/me', validate(s.profile), c.updateProfile);
router.get('/wishlist', c.getWishlist);
router.post('/wishlist', validate(z.object({ productId: s.objectId })), c.addToWishlist);
router.post('/wishlist/share', c.shareWishlist);
router.delete('/wishlist/share', c.stopSharing);
router.delete('/wishlist/:productId', c.removeFromWishlist);

module.exports = router;
