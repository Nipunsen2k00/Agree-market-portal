const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const ApiError = require('../utils/ApiError');

function verify(token, req, next) {
  try {
    const payload = jwt.verify(token, jwtSecret);
    req.user = { id: payload.sub, role: payload.role, name: payload.name };
    return next();
  } catch (err) {
    return next(ApiError.unauthorized('Invalid or expired token. Please log in again.'));
  }
}

/** Requires a valid "Authorization: Bearer <token>" header. Sets req.user. */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized());
  return verify(token, req, next);
}

/**
 * Same as authenticate, but also accepts ?token=... in the URL.
 * Only used for Server-Sent Events, because the browser's EventSource
 * cannot send an Authorization header.
 */
function authenticateQueryToken(req, res, next) {
  if (req.headers.authorization) return authenticate(req, res, next);
  if (!req.query.token) return next(ApiError.unauthorized());
  return verify(String(req.query.token), req, next);
}

/** Allows only users with one of the given roles, e.g. requireRole('farmer') */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Only ${roles.join(' / ')} accounts can do this`));
    }
    return next();
  };
}

module.exports = { authenticate, authenticateQueryToken, requireRole };
