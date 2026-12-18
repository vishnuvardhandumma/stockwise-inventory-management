const { validationResult } = require('express-validator');

/**
 * Express middleware that checks express-validator results and returns
 * a 400 response with field-level details if validation fails.
 */
const validateRequest = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const formattedErrors = result.array().map((err) => ({
    field: err.path || err.param || 'unknown',
    message: err.msg,
  }));

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: formattedErrors,
  });
};

module.exports = validateRequest;
