const router = require('express').Router();
const { param } = require('express-validator');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/farmerController');

const idParam = param('id').isInt({ min: 1 }).withMessage('Farmer id must be a positive number').toInt();

router.get('/:id', idParam, validate, asyncHandler(ctrl.profile));
router.get('/:id/reviews', idParam, validate, asyncHandler(ctrl.reviews));

module.exports = router;
