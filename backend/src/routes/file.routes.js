import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { getDoc, insertDoc, updateWithConflictRetry, isMockDbEnabled } from '../repositories/store.js';
import { putObject, getObjectStream, deleteObject } from '../integrations/storage/index.js';
import { requireAuth, requireVerified } from '../middleware/auth.middleware.js';
import { claimAccess } from '../services/claimAccess.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

// In-memory mock object store for local dev/test when USE_MOCK_DB=true
export const mockObjects = new Map();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
});

function hasImageMagicBytes(buf) {
  if (!buf || buf.length < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true;
  return false;
}

router.post(
  '/reports/:reportId',
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    return u && u.accountStatus === 'active' ? u.sessionVersion : null;
  }),
  requireVerified,
  upload.array('images', 3),
  async (req, res, next) => {
    try {
      const report = await getDoc(db(), req.params.reportId);
      if (!report || report.reporterId !== req.user.sub) {
        return res.status(404).json({
          error: { code: 'NOT_FOUND', message: 'Report not found', details: null },
        });
      }

      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({
          error: { code: 'NO_FILES', message: 'At least one image is required', details: null },
        });
      }

      const bucket = process.env.COS_FILES_BUCKET || 'mock-bucket';
      const uploadedIds = [];

      for (const f of files) {
        if (!hasImageMagicBytes(f.buffer)) {
          return res.status(400).json({
            error: { code: 'INVALID_FILE_TYPE', message: 'Only JPEG, PNG, or WebP images are allowed', details: null },
          });
        }

        // Re-encode to WebP, resize, and strip EXIF/GPS
        const webpBuffer = await sharp(f.buffer)
          .rotate()
          .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();

        const fileId = `file:${crypto.randomUUID()}`;
        const objectKey = `reports/${report._id}/${crypto.randomUUID()}.webp`;
        const sha256 = crypto.createHash('sha256').update(webpBuffer).digest('hex');

        if (isMockDbEnabled()) {
          mockObjects.set(objectKey, webpBuffer);
        } else {
          await putObject({ bucket, key: objectKey, body: webpBuffer, contentType: 'image/webp' });
        }

        try {
          await insertDoc(db(), {
            _id: fileId,
            type: 'file',
            ownerId: req.user.sub,
            reportId: report._id,
            purpose: 'report_original',
            bucket,
            objectKey,
            mime: 'image/webp',
            size: webpBuffer.length,
            sha256,
            visibility: 'private',
          });
          uploadedIds.push(fileId);
        } catch (err) {
          if (!isMockDbEnabled()) {
            await deleteObject({ bucket, key: objectKey }).catch(() => {});
          }
          throw err;
        }
      }

      await updateWithConflictRetry(db(), report._id, (d) => ({
        ...d,
        imageIds: [...(d.imageIds || []), ...uploadedIds],
      }));

      return res.status(201).json({ data: { fileIds: uploadedIds }, meta: null });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/:id', async (req, res, next) => {
  try {
    const file = await getDoc(db(), req.params.id);
    if (!file || file.type !== 'file') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found', details: null } });
    }

    const isPublic = file.visibility === 'public';
    const isOwner = req.user?.sub === file.ownerId;
    const isAdmin = req.user?.role === 'super_admin';

    if (file.purpose === 'claim_evidence' && file.claimId) {
      const claim = await getDoc(db(), file.claimId);
      const report = claim ? await getDoc(db(), claim.reportId) : null;
      const access = claimAccess(req.user, claim, report);
      if (!access.allowed || !access.canSeeEvidence) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found', details: null } });
      }
    } else if (!isPublic && !isOwner && !isAdmin) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found', details: null } });
    }

    res.setHeader('Content-Type', file.mime || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', isPublic ? 'public, max-age=3600' : 'no-store');

    if (isMockDbEnabled()) {
      const buf = mockObjects.get(file.objectKey);
      if (!buf) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Object not found', details: null } });
      }
      return res.send(buf);
    }

    const stream = getObjectStream({ bucket: file.bucket, key: file.objectKey });
    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
});

export default router;
