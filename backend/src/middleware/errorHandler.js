import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
      details: null,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || err.status || 500;
  const code = err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');

  logger.error('Request failed', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    status,
    code,
    error: err.message,
  });

  res.status(status).json({
    error: {
      code,
      message: status >= 500 ? 'An unexpected error occurred' : err.message,
      details: err.details || null,
    },
  });
}
