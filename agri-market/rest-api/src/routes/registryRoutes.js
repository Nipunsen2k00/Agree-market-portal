/**
 * SERVICE REGISTRY endpoints (service discovery).
 *   POST   /api/registry/services        register / heartbeat   (needs X-Registry-Key)
 *   GET    /api/registry/services        discover all services
 *   GET    /api/registry/services/:name  discover one service
 *   DELETE /api/registry/services/:name  deregister             (needs X-Registry-Key)
 *   GET    /api/registry/health          live health check of every service
 */
const router = require('express').Router();
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const registry = require('../services/serviceRegistry');
const { connectedUsers } = require('../services/notificationService');
const { registryKey } = require('../config/env');

/** Only trusted services (that know the shared key) may change the registry. */
function requireRegistryKey(req, res, next) {
  if (req.get('X-Registry-Key') !== registryKey) {
    return next(ApiError.unauthorized('Missing or wrong X-Registry-Key header'));
  }
  return next();
}

router.get('/services', (req, res) => {
  const data = registry.list();
  res.json({ success: true, count: data.length, data });
});

router.get('/services/:name', (req, res, next) => {
  const svc = registry.find(req.params.name);
  if (!svc) return next(ApiError.notFound(`Service "${req.params.name}" is not registered or is DOWN`));
  return res.json({ success: true, data: svc });
});

router.post(
  '/services',
  requireRegistryKey,
  [
    body('name').trim().matches(/^[A-Za-z][A-Za-z0-9_-]{1,59}$/).withMessage('name must be 2-60 letters/numbers'),
    body('type').trim().isLength({ min: 2, max: 30 }).withMessage('type is required'),
    body('endpoint').isURL({ require_tld: false }).withMessage('endpoint must be a URL'),
    body('wsdl').optional().isURL({ require_tld: false }).withMessage('wsdl must be a URL'),
    body('health').optional().isURL({ require_tld: false }).withMessage('health must be a URL'),
    body('operations').optional().isArray().withMessage('operations must be an array'),
  ],
  validate,
  (req, res) => {
    const { name, type, version, description, endpoint, wsdl, health, operations } = req.body;
    const isNew = registry.register({ name, type, version, description, endpoint, wsdl, health, operations });
    if (isNew) console.log(`[registry] ${name} registered (${endpoint})`);
    res.status(isNew ? 201 : 200).json({ success: true, message: isNew ? 'Registered' : 'Heartbeat received', data: registry.find(name) });
  }
);

router.delete(
  '/services/:name',
  requireRegistryKey,
  param('name').trim().notEmpty(),
  validate,
  (req, res, next) => {
    if (!registry.deregister(req.params.name)) return next(ApiError.notFound(`Service "${req.params.name}" is not registered`));
    console.log(`[registry] ${req.params.name} deregistered`);
    return res.status(204).send();
  }
);

router.get('/health', asyncHandler(async (req, res) => {
  const data = await registry.checkAll();
  res.json({
    success: true,
    checkedAt: new Date().toISOString(),
    liveConnections: connectedUsers(),
    data,
  });
}));

module.exports = router;
