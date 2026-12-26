import { Router } from 'express';
import {
  getDoc,
  insertDoc,
  updateWithConflictRetry,
  findWithBookmark,
} from '../repositories/store.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { assertTransition } from '../services/reportStateMachine.js';
import { recordAudit } from '../services/audit.service.js';
import { notify } from '../services/notification.service.js';
import { generateOtpCode, hashOtp } from '../services/otp.service.js';
import { encryptCode } from '../services/crypto.service.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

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

// A1. Item receipt at central office
router.post('/reports/:id/receive', async (req, res, next) => {
  try {
    const storageRef = String(req.body?.storageRef || '').trim();
    if (!storageRef) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'storageRef is required', details: null } });
    }

    const updated = await updateWithConflictRetry(db(), req.params.id, (r) => {
      if (r.kind !== 'found' || r.status !== 'published' || r.custody !== 'awaiting_deposit') {
        const err = new Error('Report is not awaiting deposit');
        err.statusCode = 409;
        throw err;
      }
      r.custody = 'stored';
      r.storage = {
        ref: storageRef,
        note: String(req.body?.note || ''),
        receivedAt: new Date().toISOString(),
        receivedBy: req.user.sub,
      };
      return r;
    });

    await recordAudit({
      adminId: req.user.sub,
      action: 'report.receive',
      targetType: 'report',
      targetId: updated._id,
      reason: `Stored at ${storageRef}`,
    });

    await notify(updated.reporterId, 'item_received', {
      title: `Item received at office: ${updated.itemName}`,
      body: 'Thank you for depositing the found item at the campus office.',
    });

    return res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    return next(err);
  }
});

// A5. Approve claim (writes approvedClaimId on report first; 409 on concurrent second approval)
router.post('/claims/:id/approve', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim || claim.type !== 'claim') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }

    // Write authoritative approvedClaimId on report first
    await updateWithConflictRetry(db(), claim.reportId, (r) => {
      if (r.custody !== 'stored') {
        const err = new Error('Item must be stored before approving a claim');
        err.statusCode = 409;
        throw err;
      }
      if (r.approvedClaimId) {
        const err = new Error('Another claim is already approved for this item');
        err.statusCode = 409;
        throw err;
      }
      r.approvedClaimId = claim._id;
      return r;
    });

    const updatedClaim = await updateWithConflictRetry(db(), claim._id, (c) => ({
      ...c,
      status: 'approved',
      decisionReason: String(req.body?.reason || 'Ownership verified'),
    }));

    // A6. Create collection OTP handover document
    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    await insertDoc(db(), {
      _id: `handover:${claim._id}`,
      type: 'handover',
      reportId: claim.reportId,
      codeHash: hashOtp(code),
      codeEncrypted: encryptCode(code),
      expiresAt,
      attempts: 0,
      otpVerifiedAt: null,
      confirmedAt: null,
      confirmedBy: null,
    });

    await recordAudit({
      adminId: req.user.sub,
      action: 'claim.approve',
      targetType: 'claim',
      targetId: claim._id,
      reason: updatedClaim.decisionReason,
    });

    const claimant = await getDoc(db(), claim.claimantId);
    await notify(claim.claimantId, 'claim_approved', {
      title: 'Your claim has been approved',
      body: `Visit the campus office with your collection code: ${code} (valid for 48 hours).`,
      email: claimant?.email || null,
    });

    return res.status(200).json({ data: updatedClaim, meta: null });
  } catch (err) {
    return next(err);
  }
});

router.post('/claims/:id/reject', async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      return res.status(400).json({ error: { code: 'REASON_REQUIRED', message: 'Rejection reason is required', details: null } });
    }
    const updated = await updateWithConflictRetry(db(), req.params.id, (c) => ({
      ...c,
      status: 'rejected',
      decisionReason: reason,
    }));
    await recordAudit({
      adminId: req.user.sub,
      action: 'claim.reject',
      targetType: 'claim',
      targetId: updated._id,
      reason,
    });
    return res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    return next(err);
  }
});

// A7. Step 1: Verify collection OTP (does NOT mark item Returned)
router.post('/handovers/:claimId/verify-otp', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '');
    const handoverId = `handover:${req.params.claimId}`;
    const handover = await getDoc(db(), handoverId);

    if (!handover) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Handover record not found', details: null } });
    }
    if (handover.otpVerifiedAt) {
      return res.status(409).json({ error: { code: 'ALREADY_VERIFIED', message: 'OTP already verified', details: null } });
    }
    if (new Date(handover.expiresAt).getTime() < Date.now()) {
      return res.status(400).json({ error: { code: 'OTP_EXPIRED', message: 'Collection OTP has expired', details: null } });
    }
    if ((handover.attempts || 0) >= 5) {
      return res.status(400).json({ error: { code: 'MAX_ATTEMPTS', message: 'Maximum OTP attempts exceeded', details: null } });
    }

    if (handover.codeHash !== hashOtp(code)) {
      await updateWithConflictRetry(db(), handoverId, (h) => ({
        ...h,
        attempts: (h.attempts || 0) + 1,
      }));
      return res.status(400).json({ error: { code: 'INVALID_OTP', message: 'Invalid collection OTP', details: null } });
    }

    const updated = await updateWithConflictRetry(db(), handoverId, (h) => ({
      ...h,
      otpVerifiedAt: new Date().toISOString(),
    }));

    return res.status(200).json({
      data: { otpVerifiedAt: updated.otpVerifiedAt, message: 'OTP verified. Proceed to confirm physical handover.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

// A7. Step 2: Confirm physical handover (marks item Returned)
router.post('/handovers/:claimId/confirm', async (req, res, next) => {
  try {
    if (req.body?.acknowledged !== true) {
      return res.status(400).json({ error: { code: 'ACK_REQUIRED', message: 'Physical handover must be acknowledged', details: null } });
    }

    const handoverId = `handover:${req.params.claimId}`;
    const handover = await getDoc(db(), handoverId);
    if (!handover || !handover.otpVerifiedAt) {
      return res.status(409).json({ error: { code: 'OTP_NOT_VERIFIED', message: 'Verify collection OTP before confirming handover', details: null } });
    }

    const elapsedMs = Date.now() - new Date(handover.otpVerifiedAt).getTime();
    if (elapsedMs > 30 * 60 * 1000) {
      return res.status(409).json({ error: { code: 'VERIFICATION_EXPIRED', message: 'OTP verification window (30 min) expired', details: null } });
    }

    const now = new Date().toISOString();
    await updateWithConflictRetry(db(), handoverId, (h) => ({
      ...h,
      confirmedAt: h.confirmedAt || now,
      confirmedBy: h.confirmedBy || req.user.sub,
    }));

    await updateWithConflictRetry(db(), handover.reportId, (r) => {
      if (r.status !== 'returned') {
        assertTransition(r.status, 'returned');
        r.status = 'returned';
      }
      r.custody = 'handed_over';
      return r;
    });

    await updateWithConflictRetry(db(), req.params.claimId, (c) => ({
      ...c,
      status: 'completed',
    }));

    // Close other open claims on this report
    const otherClaims = await findWithBookmark(db(), {
      selector: { type: 'claim', reportId: handover.reportId },
      limit: 50,
    });
    for (const oc of otherClaims.docs) {
      if (oc._id !== req.params.claimId && ['submitted', 'under_review'].includes(oc.status)) {
        await updateWithConflictRetry(db(), oc._id, (c) => ({ ...c, status: 'closed' }));
      }
    }

    await recordAudit({
      adminId: req.user.sub,
      action: 'handover.confirm',
      targetType: 'handover',
      targetId: handoverId,
      reason: 'Physical handover confirmed',
    });

    return res.status(200).json({ data: { status: 'returned', confirmedAt: now }, meta: null });
  } catch (err) {
    return next(err);
  }
});

export default router;
