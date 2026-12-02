const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { DISTRICT_NAMES } = require('../utils/districts');
const ctrl = require('../controllers/authController');
const rateLimit = require('../middleware/rateLimit');

// Max 20 login/register attempts per IP every 5 minutes -> then 429 Too Many Requests
const authLimiter = rateLimit({ windowMs: 5 * 60 * 1000, max: 20, name: 'auth' });

router.post(
  '/register',
  authLimiter,
  [
    body('fullName').trim().isLength({ min: 3, max: 100 }).withMessage('Full name must be 3-100 characters'),
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['farmer', 'buyer']).withMessage('Role must be farmer or buyer'),
    body('phone').optional({ values: 'falsy' }).matches(/^0\d{9}$/).withMessage('Phone must be 10 digits, e.g. 0771234567'),
    body('district').optional({ values: 'falsy' }).isIn(DISTRICT_NAMES).withMessage('Unknown district'),
  ],
  validate,
  asyncHandler(ctrl.register)
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  asyncHandler(ctrl.login)
);

router.get('/me', authenticate, asyncHandler(ctrl.me));

module.exports = router;
