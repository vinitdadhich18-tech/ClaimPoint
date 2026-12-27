import crypto from 'node:crypto';
import { Router } from 'express';
import sharp from 'sharp';
import { getDoc, insertDoc, updateWithConflictRetry, findWithBookmark, isMockDbEnabled } from '../repositories/store.js';
import { putObject, getObjectStream } from '../integrations/storage/index.js';
import { mockObjects } from './file.routes.js';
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

// Redact sensitive regions from a private report_original image and save a public report_public copy
router.post('/:id/redact', async (req, res, next) => {
  try {
    const { fileId, regions = [] } = req.body || {};
    const report = await getDoc(db(), req.params.id);
    if (!report || report.type !== 'report') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Report not found', details: null } });
    }
    const origFile = await getDoc(db(), fileId);
    if (!origFile || origFile.reportId !== report._id || origFile.purpose !== 'report_original') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Original image not found', details: null } });
    }

    let origBuffer;
    if (isMockDbEnabled()) {
      origBuffer = mockObjects.get(origFile.objectKey);
    } else {
      const stream = getObjectStream({ bucket: origFile.bucket, key: origFile.objectKey });
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      origBuffer = Buffer.concat(chunks);
    }
    if (!origBuffer) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Image object missing', details: null } });
    }

    const overlays = (Array.isArray(regions) ? regions : []).map((r) => ({
      input: {
        create: {
          width: Math.max(1, Math.round(r.width || 40)),
          height: Math.max(1, Math.round(r.height || 40)),
          channels: 4,
          background: { r: 34, g: 38, b: 31, alpha: 1 },
        },
      },
      left: Math.max(0, Math.round(r.x || 0)),
      top: Math.max(0, Math.round(r.y || 0)),
    }));

    const redactedBuffer = await sharp(origBuffer)
      .composite(overlays)
      .webp({ quality: 82 })
      .toBuffer();

    const publicFileId = `file:${crypto.randomUUID()}`;
    const publicKey = `reports/${report._id}/public-${crypto.randomUUID()}.webp`;
    const sha256 = crypto.createHash('sha256').update(redactedBuffer).digest('hex');

    if (isMockDbEnabled()) {
      mockObjects.set(publicKey, redactedBuffer);
    } else {
      await putObject({ bucket: origFile.bucket, key: publicKey, body: redactedBuffer, contentType: 'image/webp' });
    }

    await insertDoc(db(), {
      _id: publicFileId,
      type: 'file',
      ownerId: origFile.ownerId,
      reportId: report._id,
      purpose: 'report_public',
      bucket: origFile.bucket,
      objectKey: publicKey,
      mime: 'image/webp',
      size: redactedBuffer.length,
      sha256,
      visibility: 'public',
    });

    await updateWithConflictRetry(db(), report._id, (d) => ({
      ...d,
      publicImageIds: [...(d.publicImageIds || []), publicFileId],
    }));

    await recordAudit({
      adminId: req.user.sub,
      action: 'report.redact_image',
      targetType: 'report',
      targetId: report._id,
      reason: `Redacted ${overlays.length} region(s) into ${publicFileId}`,
    });

    return res.status(201).json({ data: { publicFileId }, meta: null });
  } catch (err) {
    return next(err);
  }
});

// Approve a found/lost original photo without visual redaction (creates a separate stripped WebP public copy)
router.post('/:id/approve-photo', async (req, res, next) => {
  try {
    const { fileId, confirmed } = req.body || {};
    if (confirmed !== true) {
      return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Explicit admin confirmation is required', details: null } });
    }

    const report = await getDoc(db(), req.params.id);
    if (!report || report.type !== 'report') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Report not found', details: null } });
    }

    const origFile = await getDoc(db(), fileId);
    if (!origFile || origFile.reportId !== report._id || origFile.purpose !== 'report_original') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Original image not found', details: null } });
    }

    if (origFile.publicCopyId) {
      return res.status(409).json({ error: { code: 'DUPLICATE_PUBLIC_COPY', message: 'A public copy already exists for this image', details: null } });
    }

    let origBuffer;
    if (isMockDbEnabled()) {
      origBuffer = mockObjects.get(origFile.objectKey);
    } else {
      const stream = getObjectStream({ bucket: origFile.bucket, key: origFile.objectKey });
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      origBuffer = Buffer.concat(chunks);
    }
    if (!origBuffer) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Image object missing', details: null } });
    }

    const cleanBuffer = await sharp(origBuffer).webp({ quality: 82 }).toBuffer();
    const publicFileId = `file:${crypto.randomUUID()}`;
    const publicKey = `reports/${report._id}/public-${crypto.randomUUID()}.webp`;
    const sha256 = crypto.createHash('sha256').update(cleanBuffer).digest('hex');

    if (isMockDbEnabled()) {
      mockObjects.set(publicKey, cleanBuffer);
    } else {
      await putObject({ bucket: origFile.bucket, key: publicKey, body: cleanBuffer, contentType: 'image/webp' });
    }

    await insertDoc(db(), {
      _id: publicFileId,
      type: 'file',
      ownerId: origFile.ownerId,
      reportId: report._id,
      purpose: 'report_public',
      sourceFileId: origFile._id,
      bucket: origFile.bucket,
      objectKey: publicKey,
      mime: 'image/webp',
      size: cleanBuffer.length,
      sha256,
      visibility: 'public',
    });

    await updateWithConflictRetry(db(), origFile._id, (f) => ({
      ...f,
      publicCopyId: publicFileId,
    }));

    await updateWithConflictRetry(db(), report._id, (d) => ({
      ...d,
      publicImageIds: [...(d.publicImageIds || []), publicFileId],
    }));

    await recordAudit({
      adminId: req.user.sub,
      action: 'report.approve_photo_no_redaction',
      targetType: 'report',
      targetId: report._id,
      reason: `Approved photo ${origFile._id} without visual redaction -> ${publicFileId}`,
    });

    return res.status(201).json({ data: { publicFileId }, meta: null });
  } catch (err) {
    return next(err);
  }
});

export default router;
