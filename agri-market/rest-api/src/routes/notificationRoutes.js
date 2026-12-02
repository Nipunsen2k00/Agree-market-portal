const router = require('express').Router();
const { param } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authenticateQueryToken } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const ctrl = require('../controllers/notificationController');

// SSE stream must be registered before router.use(authenticate) (token comes in the URL)
router.get('/stream', authenticateQueryToken, ctrl.stream);

router.use(authenticate);
router.get('/', asyncHandler(ctrl.list));
router.patch('/read-all', asyncHandler(ctrl.markAllRead));
router.patch(
  '/:id/read',
  param('id').isInt({ min: 1 }).withMessage('Notification id must be a positive number').toInt(),
  validate,
  asyncHandler(ctrl.markRead)
);

module.exports = router;
