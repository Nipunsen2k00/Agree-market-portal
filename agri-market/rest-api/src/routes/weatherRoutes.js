const router = require('express').Router();
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/weatherController');

router.get('/districts', ctrl.districts);
router.get('/:district', asyncHandler(ctrl.byDistrict));

module.exports = router;
