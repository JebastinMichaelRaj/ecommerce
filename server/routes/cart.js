const router = require('express').Router();
const c = require('../controllers/cartController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const s = require('../utils/schemas');

router.use(protect);
router.get('/', c.get);
router.post('/', validate(s.cartAdd), c.add);
router.post('/merge', validate(s.cartMerge), c.merge);
router.delete('/', c.clear);
router.put('/:itemId', validate(s.cartUpdate), c.update);
router.delete('/:itemId', c.remove);

module.exports = router;
