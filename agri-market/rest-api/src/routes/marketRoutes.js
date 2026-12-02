const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/marketController');

const cropParam = param('cropName').trim().isLength({ min: 2, max: 60 }).withMessage('Crop name must be 2-60 characters');
const marketQuery = query('market').optional().trim().isLength({ max: 60 });

router.get('/crops', asyncHandler(ctrl.crops));
router.get('/markets', asyncHandler(ctrl.markets));

router.get('/prices/:cropName', [cropParam, marketQuery], validate, asyncHandler(ctrl.prices));

router.get(
  '/history/:cropName',
  [cropParam, marketQuery, query('days').optional().isInt({ min: 1, max: 90 }).withMessage('days must be 1-90').toInt()],
  validate,
  asyncHandler(ctrl.history)
);

router.post(
  '/check-price',
  [
    body('cropName').trim().isLength({ min: 2, max: 60 }).withMessage('cropName is required'),
    body('offeredPrice').isFloat({ min: 0.01 }).withMessage('offeredPrice must be greater than 0').toFloat(),
  ],
  validate,
  asyncHandler(ctrl.checkPrice)
);

module.exports = router;
