const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/orderController');

const STATUSES = ['pending', 'accepted', 'rejected', 'completed', 'cancelled'];
const idParam = param('id').isInt({ min: 1 }).withMessage('Order id must be a positive number').toInt();

router.use(authenticate); // every order route needs a logged-in user

router.get(
  '/',
  query('status').optional().isIn(STATUSES).withMessage(`status must be one of: ${STATUSES.join(', ')}`),
  validate,
  asyncHandler(ctrl.list)
);

router.get('/:id', idParam, validate, asyncHandler(ctrl.getById));

router.post(
  '/',
  requireRole('buyer'),
  [
    body('listingId').isInt({ min: 1 }).withMessage('listingId is required').toInt(),
    body('quantity').isFloat({ min: 0.01 }).withMessage('Quantity must be greater than 0').toFloat(),
    body('deliveryAddress').trim().isLength({ min: 5, max: 255 }).withMessage('Delivery address must be 5-255 characters'),
  ],
  validate,
  asyncHandler(ctrl.create)
);

router.patch(
  '/:id/status',
  [
    idParam,
    body('status')
      .isIn(['accepted', 'rejected', 'completed', 'cancelled'])
      .withMessage('Status must be accepted, rejected, completed or cancelled'),
  ],
  validate,
  asyncHandler(ctrl.updateStatus)
);

// Buyer rates the farmer after a completed order
router.post(
  '/:id/review',
  requireRole('buyer'),
  [
    idParam,
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be a whole number from 1 to 5').toInt(),
    body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Comment max 500 characters'),
  ],
  validate,
  asyncHandler(ctrl.review)
);

module.exports = router;
