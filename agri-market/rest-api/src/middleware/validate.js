const { validationResult } = require('express-validator');

/**
 * Runs after express-validator rules. If any rule failed, responds with
 * 422 Unprocessable Entity and a list of field errors.
 */
module.exports = function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  return res.status(422).json({
    success: false,
    message: 'Validation failed',
    details: result.array().map((e) => ({ field: e.path, message: e.msg })),
  });
};
