const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireSameOrigin(allowedOrigin) {
  return (req, res, next) => {
    if (!STATE_CHANGING_METHODS.has(req.method)) {
      return next();
    }

    const origin = req.headers.origin;
    if (origin && allowedOrigin && origin !== allowedOrigin) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN_ORIGIN',
          message: 'Cross-origin state-changing request rejected',
          details: null,
        },
      });
    }

    return next();
  };
}
