const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let { details } = err;

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  }

  // PostgreSQL errors
  if (err.code === '23505') { status = 409; message = 'A record with this value already exists'; }
  if (err.code === '23503') { status = 400; message = 'Referenced record does not exist'; }
  if (err.code === '23514') { status = 400; message = 'Value violates a database rule'; }

  if (status >= 500) {
    console.error(err);
    if (!(err instanceof ApiError)) message = 'Internal server error';
  }

  res.status(status).json({ success: false, message, ...(details ? { details } : {}) });
}

module.exports = { notFound, errorHandler };
