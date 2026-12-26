import { Router } from 'express';
import { getDoc, updateWithConflictRetry, findWithBookmark } from '../repositories/store.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { assertTransition } from '../services/reportStateMachine.js';
import { recordAudit } from '../services/audit.service.js';
import { notify } from '../services/notification.service.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

const requireAdminOtp = [
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    if (!u || u.accountStatus !== 'active') return null;
    return u.sessionVersion;
  }),
  requireRole('super_admin'),
  (req, res, next) => {
    if (!req.user?.adminOtpVerified) {
      return res.status(403).json({
        error: { code: 'ADMIN_OTP_REQUIRED', message: 'Admin OTP verification required', details: null },
      });
    }
    return next();
  },
];

router.use(requireAdminOtp);

router.get('/', async (req, res, next) => {
  try {
    const { status, bookmark, limit = '20' } = req.query;
    const selector = { type: 'report' };
    if (status) selector.status = status;

    const result = await findWithBookmark(db(), {
      selector,
      sort: [{ createdAt: 'desc' }],
      limit: Math.min(Number.parseInt(limit, 10) || 20, 50),
      bookmark: bookmark || undefined,
    });
    res.status(200).json({ data: result.docs, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

async function transitionReport(req, res, next, targetStatus, requireReason = true) {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (requireReason && !reason) {
      return res.status(400).json({
        error: { code: 'REASON_REQUIRED', message: 'A reason is required for this action', details: null },
      });
    }

    const updated = await updateWithConflictRetry(db(), req.params.id, (d) => {
      assertTransition(d.status, targetStatus);
      d.status = targetStatus;
      if (targetStatus === 'published' && !d.expiresAt) {
        d.expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
      }
      d.statusHistory = [
        ...(d.statusHistory || []),
        { status: targetStatus, reason, at: new Date().toISOString(), by: req.user.sub },
      ];
      return d;
    });

    await recordAudit({
      adminId: req.user.sub,
      action: `report.${targetStatus}`,
      targetType: 'report',
      targetId: updated._id,
      reason,
    });

    const reporter = await getDoc(db(), updated.reporterId);
    if (reporter) {
      await notify(reporter._id, `report_${targetStatus}`, {
        title: `Report ${targetStatus.replace('_', ' ')}: ${updated.itemName}`,
        body: reason || `Your report "${updated.itemName}" is now ${targetStatus}.`,
        email: reporter.email,
      });
    }

    return res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    return next(err);
  }
}

router.post('/:id/approve', (req, res, next) => transitionReport(req, res, next, 'published', false));
router.post('/:id/reject', (req, res, next) => transitionReport(req, res, next, 'rejected', true));
router.post('/:id/request-changes', (req, res, next) => transitionReport(req, res, next, 'changes_requested', true));
router.post('/:id/hide', (req, res, next) => transitionReport(req, res, next, 'hidden', true));
router.post('/:id/unhide', (req, res, next) => transitionReport(req, res, next, 'published', true));

router.post('/:id/extend', async (req, res, next) => {
  try {
    const days = Number.parseInt(req.body?.days || '30', 10);
    const updated = await updateWithConflictRetry(db(), req.params.id, (d) => {
      const base = d.expiresAt ? new Date(d.expiresAt).getTime() : Date.now();
      d.expiresAt = new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
      return d;
    });
    await recordAudit({
      adminId: req.user.sub,
      action: 'report.extend',
      targetType: 'report',
      targetId: updated._id,
      reason: `Extended by ${days} days`,
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

export default router;
