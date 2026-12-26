import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getDoc,
  insertDoc,
  updateWithConflictRetry,
  findWithBookmark,
} from '../repositories/store.js';
import { requireAuth, requireVerified } from '../middleware/auth.middleware.js';
import { claimAccess, serializeClaimForRole } from '../services/claimAccess.js';
import { decryptCode, encryptCode, maskContactInfo } from '../services/crypto.service.js';
import { generateOtpCode, hashOtp } from '../services/otp.service.js';
import { notify } from '../services/notification.service.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

const loadActiveSession = async (userId) => {
  const u = await getDoc(db(), userId);
  if (!u || u.accountStatus !== 'active') return null;
  return u.sessionVersion;
};

const createClaimSchema = z.object({
  explanation: z.string().trim().min(10).max(2000),
  answers: z.object({
    whenLost: z.string().trim().min(2).max(200),
    whereLost: z.string().trim().min(2).max(200),
    distinguishingFeatures: z.string().trim().min(2).max(500),
  }),
});

router.use(requireAuth(loadActiveSession));

// Submit a claim on a found, published, stored report
router.post('/reports/:reportId/claims', requireVerified, async (req, res, next) => {
  try {
    if (req.user.role === 'super_admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin cannot submit claims', details: null } });
    }

    const report = await getDoc(db(), req.params.reportId);
    if (!report || report.type !== 'report' || report.kind !== 'found' || report.status !== 'published' || report.custody !== 'stored') {
      return res.status(409).json({ error: { code: 'CLAIM_NOT_ALLOWED', message: 'Item is not open for claims', details: null } });
    }
    if (report.reporterId === req.user.sub) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Finder cannot claim their own found report', details: null } });
    }

    const parsed = createClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid claim data', details: parsed.error.issues } });
    }

    const reportUuid = report._id.replace(/^report:/, '');
    const claimId = `claim:${reportUuid}:${req.user.sub}`;

    const doc = await insertDoc(db(), {
      _id: claimId,
      type: 'claim',
      reportId: report._id,
      claimantId: req.user.sub,
      explanation: parsed.data.explanation,
      answers: parsed.data.answers,
      evidenceFileIds: [],
      status: 'submitted',
      decisionReason: null,
      archivedAt: null,
    });

    await notify(report.reporterId, 'new_claim', {
      title: `New claim on ${report.itemName}`,
      body: 'A claimant has submitted an ownership claim for review by the campus office.',
    });

    return res.status(201).json({ data: doc, meta: null });
  } catch (err) {
    if (err?.status === 409) {
      return res.status(409).json({ error: { code: 'DUPLICATE_CLAIM', message: 'You have already submitted a claim for this item', details: null } });
    }
    return next(err);
  }
});

router.get('/claims/mine', async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), {
      selector: { type: 'claim', claimantId: req.user.sub },
      sort: [{ createdAt: 'desc' }],
      limit: 50,
    });
    res.status(200).json({ data: result.docs, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

router.get('/claims/:id', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim || claim.type !== 'claim') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }
    const report = await getDoc(db(), claim.reportId);
    const access = claimAccess(req.user, claim, report);
    if (!access.allowed) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }
    return res.status(200).json({ data: serializeClaimForRole(claim, access), meta: null });
  } catch (err) {
    return next(err);
  }
});

router.post('/claims/:id/withdraw', async (req, res, next) => {
  try {
    const updated = await updateWithConflictRetry(db(), req.params.id, (c) => {
      if (c.claimantId !== req.user.sub) {
        const err = new Error('Not found');
        err.statusCode = 404;
        throw err;
      }
      if (!['submitted', 'under_review'].includes(c.status)) {
        const err = new Error('Cannot withdraw decided claim');
        err.statusCode = 409;
        throw err;
      }
      return { ...c, status: 'withdrawn' };
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

// Discussion messages (phone/email masked on server)
router.get('/claims/:id/messages', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    const report = await getDoc(db(), claim.reportId);
    const access = claimAccess(req.user, claim, report);
    if (!access.allowed || !access.canSeeThread) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }

    const result = await findWithBookmark(db(), {
      selector: { type: 'message', claimId: claim._id },
      sort: [{ createdAt: 'asc' }],
      limit: 100,
    });
    const visible = result.docs.filter((m) => !m.hidden || access.role === 'super_admin');
    return res.status(200).json({ data: visible, meta: null });
  } catch (err) {
    return next(err);
  }
});

router.post('/claims/:id/messages', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    const report = await getDoc(db(), claim.reportId);
    const access = claimAccess(req.user, claim, report);
    if (!access.allowed || !access.canSeeThread) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }

    const body = maskContactInfo(String(req.body?.body || '').trim());
    if (!body) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Message body is required', details: null } });
    }

    const msg = await insertDoc(db(), {
      _id: `message:${crypto.randomUUID()}`,
      type: 'message',
      claimId: claim._id,
      authorId: req.user.sub,
      authorRole: access.role,
      kind: req.body?.kind || 'question',
      body,
      questionStatus: 'open',
      hidden: false,
    });

    return res.status(201).json({ data: msg, meta: null });
  } catch (err) {
    return next(err);
  }
});

// Claimant-only collection code decryption
router.get('/claims/:id/collection-code', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim || claim.claimantId !== req.user.sub) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }
    const handover = await getDoc(db(), `handover:${claim._id}`);
    if (!handover) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Collection code not generated', details: null } });
    }
    const code = decryptCode(handover.codeEncrypted);
    return res.status(200).json({ data: { code, expiresAt: handover.expiresAt }, meta: null });
  } catch (err) {
    return next(err);
  }
});

router.post('/claims/:id/collection-code/regenerate', async (req, res, next) => {
  try {
    const claim = await getDoc(db(), req.params.id);
    if (!claim || (claim.claimantId !== req.user.sub && req.user.role !== 'super_admin')) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Claim not found', details: null } });
    }
    const code = generateOtpCode();
    const updated = await updateWithConflictRetry(db(), `handover:${claim._id}`, (h) => ({
      ...h,
      codeHash: hashOtp(code),
      codeEncrypted: encryptCode(code),
      attempts: 0,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    }));
    return res.status(200).json({ data: { expiresAt: updated.expiresAt }, meta: null });
  } catch (err) {
    return next(err);
  }
});

export default router;
