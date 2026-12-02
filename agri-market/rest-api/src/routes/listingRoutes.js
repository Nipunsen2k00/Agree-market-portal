const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { DISTRICT_NAMES } = require('../utils/districts');
const ctrl = require('../controllers/listingController');

const UNITS = ['kg', 'g', 'unit', 'bunch'];
const SORTS = ['newest', 'price_asc', 'price_desc', 'quantity_desc', 'rating_desc'];
const idParam = param('id').isInt({ min: 1 }).withMessage('Listing id must be a positive number').toInt();

// Rules shared by create (all required) and update (all optional)
const listingRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('title')).trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3-100 characters'),
    body('description').optional({ values: 'null' }).trim().isLength({ max: 500 }).withMessage('Description max 500 characters'),
    f(body('quantity')).isFloat({ min: optional ? 0 : 0.01 }).withMessage('Quantity must be a positive number').toFloat(),
    f(body('unit')).isIn(UNITS).withMessage(`Unit must be one of: ${UNITS.join(', ')}`),
    f(body('pricePerUnit')).isFloat({ min: 0.01 }).withMessage('Price must be greater than 0').toFloat(),
    f(body('district')).isIn(DISTRICT_NAMES).withMessage('Unknown district'),
  ];
};

router.get(
  '/',
  [
    query('cropId').optional().isInt({ min: 1 }).withMessage('cropId must be a number'),
    query('district').optional().isIn(DISTRICT_NAMES).withMessage('Unknown district'),
    query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be a number'),
    query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be a number'),
    query('sort').optional().isIn(SORTS).withMessage(`sort must be one of: ${SORTS.join(', ')}`),
    query('page').optional().isInt({ min: 1 }).withMessage('page must be 1 or more').toInt(),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be 1-50').toInt(),
  ],
  validate,
  asyncHandler(ctrl.list)
);

router.get('/mine', authenticate, requireRole('farmer'), asyncHandler(ctrl.mine));
router.get('/:id', idParam, validate, asyncHandler(ctrl.getById));
// Service composition: listing + SOAP fair price + SOAP price history + weather + reviews
router.get('/:id/insights', idParam, validate, asyncHandler(ctrl.insights));

router.post(
  '/',
  authenticate,
  requireRole('farmer'),
  [body('cropId').isInt({ min: 1 }).withMessage('cropId is required').toInt(), ...listingRules(false)],
  validate,
  asyncHandler(ctrl.create)
);

router.put('/:id', authenticate, requireRole('farmer'), [idParam, ...listingRules(true)], validate, asyncHandler(ctrl.update));
router.delete('/:id', authenticate, requireRole('farmer'), idParam, validate, asyncHandler(ctrl.remove));

module.exports = router;
