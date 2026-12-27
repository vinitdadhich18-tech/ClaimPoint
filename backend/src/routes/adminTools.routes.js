import { Router } from 'express';
import {
  getDoc,
  insertDoc,
  updateWithConflictRetry,
  findWithBookmark,
} from '../repositories/store.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { recordAudit } from '../services/audit.service.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';
const auditDb = () => process.env.CLOUDANT_AUDIT_DB || 'claimpoint_audit';

router.use(
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    return u && u.accountStatus === 'active' ? u.sessionVersion : null;
  }),
  requireRole('super_admin'),
  (req, res, next) => {
    if (!req.user?.adminOtpVerified) {
      return res.status(403).json({
        error: { code: 'ADMIN_OTP_REQUIRED', message: 'Admin OTP verification required', details: null },
      });
    }
    return next();
  }
);

// User moderation: warn, suspend, block, reinstate
router.post('/users/:id/moderate', async (req, res, next) => {
  try {
    const { action, reason, suspendedUntil = null } = req.body || {};
    if (!['warning', 'suspend', 'block', 'reinstate'].includes(action) || !String(reason || '').trim()) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid action and reason required', details: null } });
    }

    const target = await getDoc(db(), req.params.id);
    if (!target || target.type !== 'user') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found', details: null } });
    }
    if (target.role === 'super_admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot moderate Super Admin', details: null } });
    }

    const statusMap = {
      warning: target.accountStatus,
      suspend: 'suspended',
      block: 'blocked',
      reinstate: 'active',
    };

    const updated = await updateWithConflictRetry(db(), target._id, (u) => ({
      ...u,
      accountStatus: statusMap[action],
      suspendedUntil: action === 'suspend' ? suspendedUntil : null,
      sessionVersion: (u.sessionVersion || 1) + 1,
    }));

    await insertDoc(db(), {
      _id: `moderation:${target._id}:${Date.now()}`,
      type: 'moderation',
      userId: target._id,
      action,
      reason,
      adminId: req.user.sub,
    });

    await recordAudit({
      adminId: req.user.sub,
      action: `user.${action}`,
      targetType: 'user',
      targetId: target._id,
      reason,
    });

    return res.status(200).json({ data: { id: updated._id, accountStatus: updated.accountStatus }, meta: null });
  } catch (err) {
    return next(err);
  }
});

// Read-only audit log
router.get('/audit', async (req, res, next) => {
  try {
    const result = await findWithBookmark(auditDb(), {
      selector: { type: 'audit' },
      sort: [{ createdAt: 'desc' }],
      limit: 50,
      bookmark: req.query.bookmark || undefined,
    });
    res.status(200).json({ data: result.docs, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

// Analytics computed from real data
router.get('/analytics', async (_req, res, next) => {
  try {
    const reports = await findWithBookmark(db(), { selector: { type: 'report' }, limit: 500 });
    const claims = await findWithBookmark(db(), { selector: { type: 'claim' }, limit: 500 });

    const docs = reports.docs;
    const totalLost = docs.filter((r) => r.kind === 'lost').length;
    const totalFound = docs.filter((r) => r.kind === 'found').length;
    const returned = docs.filter((r) => r.status === 'returned').length;
    const unclaimed = docs.filter((r) => r.kind === 'found' && r.custody === 'stored' && r.status === 'published').length;
    const activeClaims = claims.docs.filter((c) => ['submitted', 'under_review', 'approved'].includes(c.status)).length;

    res.status(200).json({
      data: { totalLost, totalFound, returned, unclaimed, activeClaims },
      meta: null,
    });
  } catch (err) {
    next(err);
  }
});

export function neutralizeCsvCell(value) {
  const str = String(value ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe}"`;
}

// CSV export with allow-list and formula-injection neutralization
router.get('/export/reports.csv', async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), { selector: { type: 'report' }, limit: 500 });
    const header = ['_id', 'kind', 'itemName', 'category', 'locationId', 'eventDate', 'status', 'custody'];
    const lines = [
      header.join(','),
      ...result.docs.map((r) => header.map((col) => neutralizeCsvCell(r[col])).join(',')),
    ];

    await recordAudit({
      adminId: req.user.sub,
      action: 'export.reports_csv',
      targetType: 'export',
      targetId: 'reports.csv',
      reason: 'Admin CSV export',
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="claimpoint-reports.csv"');
    res.status(200).send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getDoc(db(), 'settings:app');
    res.status(200).json({ data: settings, meta: null });
  } catch (err) {
    next(err);
  }
});

// List claims (admin only, paginated & filterable)
router.get('/claims', async (req, res, next) => {
  try {
    const { status, limit = '25', bookmark } = req.query;
    const selector = { type: 'claim' };
    if (status) selector.status = status;

    const result = await findWithBookmark(db(), {
      selector,
      sort: [{ createdAt: 'desc' }],
      limit: Math.min(Number.parseInt(limit, 10) || 25, 100),
      bookmark: bookmark || undefined,
    });

    const safeClaims = result.docs.map((c) => ({
      _id: c._id,
      reportId: c.reportId,
      claimantId: c.claimantId,
      status: c.status,
      explanation: c.explanation,
      answers: c.answers,
      decisionReason: c.decisionReason || null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    res.status(200).json({ data: safeClaims, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

// List users (admin only, safe fields only — never passwordHash or OTPs)
router.get('/users', async (req, res, next) => {
  try {
    const { role, accountStatus, limit = '25', bookmark } = req.query;
    const selector = { type: 'user' };
    if (role) selector.role = role;
    if (accountStatus) selector.accountStatus = accountStatus;

    const result = await findWithBookmark(db(), {
      selector,
      sort: [{ createdAt: 'desc' }],
      limit: Math.min(Number.parseInt(limit, 10) || 25, 100),
      bookmark: bookmark || undefined,
    });

    const safeUsers = result.docs.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      emailVerified: Boolean(u.emailVerified),
      accountStatus: u.accountStatus,
      suspendedUntil: u.suspendedUntil || null,
      createdAt: u.createdAt,
    }));

    res.status(200).json({ data: safeUsers, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

export default router;
