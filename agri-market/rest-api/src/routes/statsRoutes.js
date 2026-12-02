const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/statsController');

router.get('/me', authenticate, asyncHandler(ctrl.me));

module.exports = router;
