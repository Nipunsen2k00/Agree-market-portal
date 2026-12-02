const router = require('express').Router();
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const adminCtrl = require('../controllers/adminController');
const marketCtrl = require('../controllers/marketController');

router.use(authenticate, requireRole('admin')); // admins only

router.get(
  '/users',
  query('role').optional().isIn(['farmer', 'buyer', 'admin']).withMessage('role must be farmer, buyer or admin'),
  validate,
  asyncHandler(adminCtrl.users)
);

/**
 * Publish a market price. The REST API forwards it to the SOAP service's
 * PROTECTED UpdateMarketPrice operation with a WS-Security UsernameToken header.
 */
router.post(
  '/market-prices',
  [
    body('cropName').trim().isLength({ min: 2, max: 60 }).withMessage('cropName is required'),
    body('market').trim().isLength({ min: 2, max: 60 }).withMessage('market must be 2-60 characters'),
    body('minPrice').isFloat({ min: 0.01 }).withMessage('minPrice must be greater than 0').toFloat(),
    body('maxPrice')
      .isFloat({ min: 0.01 }).withMessage('maxPrice must be greater than 0').toFloat()
      .custom((max, { req }) => max >= Number(req.body.minPrice)).withMessage('maxPrice must be >= minPrice'),
    body('priceDate').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('priceDate must be YYYY-MM-DD')
      .custom((d) => new Date(d) <= new Date()).withMessage('priceDate cannot be in the future'),
  ],
  validate,
  asyncHandler(marketCtrl.publishPrice)
);

module.exports = router;
