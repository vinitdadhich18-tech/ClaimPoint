import { verifyAuthToken } from '../services/auth.service.js';

export function requireAuth(getUserSessionVersion) {
  return async (req, res, next) => {
    try {
      const token = req.cookies?.claimpoint_token;
      if (!token) {
        return res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            details: null,
          },
        });
      }

      const payload = verifyAuthToken(token);

      if (typeof getUserSessionVersion === 'function') {
        const currentVersion = await getUserSessionVersion(payload.sub);
        if (currentVersion === null || currentVersion !== payload.sessionVersion) {
          return res.status(401).json({
            error: {
              code: 'SESSION_REVOKED',
              message: 'Session is no longer valid',
              details: null,
            },
          });
        }
      }

      req.user = payload;
      return next();
    } catch {
      return res.status(401).json({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired authentication token',
          details: null,
        },
      });
    }
  };
}

export function requireVerified(req, res, next) {
  if (!req.user?.emailVerified) {
    return res.status(403).json({
      error: {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your college email first',
        details: null,
      },
    });
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to perform this action',
          details: null,
        },
      });
    }
    return next();
  };
}

export function requireOwnership(getOwnerId) {
  return async (req, res, next) => {
    const ownerId = await getOwnerId(req);
    if (!req.user || (ownerId !== req.user.sub && req.user.role !== 'super_admin')) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not own this resource',
          details: null,
        },
      });
    }
    return next();
  };
}
