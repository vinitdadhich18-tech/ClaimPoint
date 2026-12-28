import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { requestIdMiddleware } from './middleware/requestId.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { requireSameOrigin } from './middleware/csrf.middleware.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { checkCloudantHealth } from './integrations/cloudant/client.js';
import { checkStorageHealth } from './integrations/storage/index.js';
import authRoutes from './routes/auth.routes.js';
import adminAuthRoutes from './routes/adminAuth.routes.js';
import reportRoutes from './routes/report.routes.js';
import adminReportRoutes from './routes/adminReport.routes.js';
import fileRoutes from './routes/file.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import claimRoutes from './routes/claim.routes.js';
import adminClaimRoutes from './routes/adminClaim.routes.js';
import adminToolsRoutes from './routes/adminTools.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust 1 proxy hop (IBM Cloud Code Engine / reverse proxy)
app.set('trust proxy', 1);

const allowedOrigin = process.env.APP_BASE_URL || 'http://localhost:5173';

export function shouldUpgradeInsecureRequests() {
  const baseUrl = process.env.APP_BASE_URL || '';
  if (baseUrl.startsWith('http://')) return false;
  return baseUrl.startsWith('https://') || process.env.NODE_ENV === 'production';
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'blob:'],
        'upgrade-insecure-requests': shouldUpgradeInsecureRequests() ? [] : null,
      },
    },
  })
);
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(requestIdMiddleware);
app.use(requireSameOrigin(allowedOrigin));

const apiLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 300 });
app.use('/api', apiLimiter);

// Health check (process is up; no cloud calls)
app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      service: 'claimpoint-backend',
      timestamp: new Date().toISOString(),
    },
    meta: null,
  });
});

// Backward-compatible health endpoint
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'claimpoint-backend',
    timestamp: new Date().toISOString(),
  });
});

// Readiness check (verifies Cloudant and configured storage)
app.get('/api/v1/ready', async (_req, res) => {
  const [cloudant, storage] = await Promise.all([
    checkCloudantHealth(),
    checkStorageHealth(),
  ]);

  const dependencies = {
    cloudant: cloudant.ok ? 'up' : 'down',
    storage: storage.ok ? 'up' : 'down',
  };

  if (!cloudant.ok || !storage.ok) {
    const failing = [];
    if (!cloudant.ok) failing.push('cloudant');
    if (!storage.ok) failing.push('storage');

    return res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: `Dependent service(s) unavailable: ${failing.join(', ')}`,
        details: dependencies,
      },
    });
  }

  return res.status(200).json({
    data: {
      status: 'ready',
      dependencies,
    },
    meta: null,
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin/auth', adminAuthRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/admin/reports', adminReportRoutes);
app.use('/api/v1/files', fileRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1', claimRoutes);
app.use('/api/v1/admin', adminClaimRoutes);
app.use('/api/v1/admin', adminToolsRoutes);

// In production, serve the built React frontend from frontend/dist
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '../../frontend/dist');
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
