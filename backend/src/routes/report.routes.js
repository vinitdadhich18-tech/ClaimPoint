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
import { assertTransition, canOwnerEdit } from '../services/reportStateMachine.js';
import { serializePublicReport } from '../serializers/report.serializer.js';
import { scorePair } from '../services/scoring.service.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

const loadActiveSession = async (userId) => {
  const u = await getDoc(db(), userId);
  if (!u || u.accountStatus !== 'active') return null;
  return u.sessionVersion;
};

const createReportSchema = z.object({
  kind: z.enum(['lost', 'found']),
  itemName: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(2000),
  locationId: z.string().trim().min(1).max(60),
  locationDetail: z.string().trim().max(200).optional().default(''),
  eventDate: z.string().min(4).max(30),
  additionalInfo: z.string().trim().max(1000).optional().default(''),
  privateDetails: z.string().trim().max(1000).optional().default(''),
  noPhotoReason: z.string().trim().max(300).optional().default(''),
});

// Public browse/search/filter
router.get('/', async (req, res, next) => {
  try {
    const { kind, q, category, locationId, sort = 'newest', bookmark, limit = '20' } = req.query;
    const nowIso = new Date().toISOString();

    const selector = {
      type: 'report',
      status: 'published',
    };
    if (kind === 'lost' || kind === 'found') selector.kind = kind;
    if (category && category !== 'all') selector.category = category;
    if (locationId && locationId !== 'all') selector.locationId = locationId;

    const result = await findWithBookmark(db(), {
      selector,
      sort: [{ createdAt: sort === 'oldest' ? 'asc' : 'desc' }],
      limit: Math.min(Number.parseInt(limit, 10) || 20, 50),
      bookmark: bookmark || undefined,
    });

    const qLower = String(q || '').trim().toLowerCase();
    const visible = result.docs
      .filter((r) => !r.expiresAt || r.expiresAt > nowIso)
      .filter((r) =>
        qLower
          ? r.itemName.toLowerCase().includes(qLower) ||
            r.description.toLowerCase().includes(qLower)
          : true
      )
      .map(serializePublicReport);

    res.status(200).json({
      data: visible,
      meta: { bookmark: result.bookmark, count: visible.length },
    });
  } catch (err) {
    next(err);
  }
});

// Owner's reports
router.get('/mine', requireAuth(loadActiveSession), async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), {
      selector: { type: 'report', reporterId: req.user.sub },
      sort: [{ createdAt: 'desc' }],
      limit: 50,
    });
    res.status(200).json({ data: result.docs, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

// Create report
router.post('/', requireAuth(loadActiveSession), requireVerified, async (req, res, next) => {
  try {
    const parsed = createReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid report data', details: parsed.error.issues },
      });
    }

    const reportId = `report:${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const doc = await insertDoc(db(), {
      _id: reportId,
      type: 'report',
      ...parsed.data,
      reporterId: req.user.sub,
      status: 'under_review',
      custody: parsed.data.kind === 'found' ? 'awaiting_deposit' : 'not_applicable',
      storage: null,
      imageIds: [],
      publicImageIds: [],
      approvedClaimId: null,
      expiresAt: null,
      archivedAt: null,
      statusHistory: [{ status: 'under_review', at: now, by: req.user.sub }],
    });

    return res.status(201).json({ data: doc, meta: null });
  } catch (err) {
    return next(err);
  }
});

// Get single report (public if published; owner & admin see more)
router.get('/:id', async (req, res, next) => {
  try {
    const report = await getDoc(db(), req.params.id);
    if (!report || report.type !== 'report') {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Report not found', details: null },
      });
    }

    const isOwner = req.user?.sub === report.reporterId;
    const isAdmin = req.user?.role === 'super_admin';

    if (report.status !== 'published' && !isOwner && !isAdmin) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Report not found', details: null },
      });
    }

    // Opposite-kind public match suggestions
    const oppositeKind = report.kind === 'lost' ? 'found' : 'lost';
    const candidates = await findWithBookmark(db(), {
      selector: { type: 'report', status: 'published', kind: oppositeKind },
      limit: 20,
    });
    const matches = candidates.docs
      .map((c) => ({ item: serializePublicReport(c), ...scorePair(report, c) }))
      .filter((m) => m.match)
      .slice(0, 5);

    if (isOwner || isAdmin) {
      return res.status(200).json({ data: { ...report, matches }, meta: null });
    }

    return res.status(200).json({
      data: { ...serializePublicReport(report), matches },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

// Owner edit while under_review or changes_requested
router.patch('/:id', requireAuth(loadActiveSession), async (req, res, next) => {
  try {
    const report = await getDoc(db(), req.params.id);
    if (!report || report.reporterId !== req.user.sub) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Report not found', details: null },
      });
    }
    if (!canOwnerEdit(report.status)) {
      return res.status(409).json({
        error: { code: 'EDIT_NOT_ALLOWED', message: 'Report cannot be edited in its current status', details: null },
      });
    }

    const allowedFields = ['itemName', 'category', 'description', 'locationId', 'locationDetail', 'eventDate', 'additionalInfo', 'privateDetails'];
    const updated = await updateWithConflictRetry(db(), report._id, (d) => {
      for (const f of allowedFields) {
        if (req.body[f] !== undefined) d[f] = req.body[f];
      }
      return d;
    });

    return res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/resubmit', requireAuth(loadActiveSession), async (req, res, next) => {
  try {
    const updated = await updateWithConflictRetry(db(), req.params.id, (d) => {
      if (d.reporterId !== req.user.sub) {
        const err = new Error('Not found');
        err.statusCode = 404;
        throw err;
      }
      assertTransition(d.status, 'under_review');
      d.status = 'under_review';
      d.statusHistory = [...(d.statusHistory || []), { status: 'under_review', at: new Date().toISOString(), by: req.user.sub }];
      return d;
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/resolve', requireAuth(loadActiveSession), async (req, res, next) => {
  try {
    const updated = await updateWithConflictRetry(db(), req.params.id, (d) => {
      if (d.reporterId !== req.user.sub) {
        const err = new Error('Not found');
        err.statusCode = 404;
        throw err;
      }
      assertTransition(d.status, 'resolved');
      d.status = 'resolved';
      d.statusHistory = [...(d.statusHistory || []), { status: 'resolved', at: new Date().toISOString(), by: req.user.sub }];
      return d;
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/renew', requireAuth(loadActiveSession), async (req, res, next) => {
  try {
    const updated = await updateWithConflictRetry(db(), req.params.id, (d) => {
      if (d.reporterId !== req.user.sub) {
        const err = new Error('Not found');
        err.statusCode = 404;
        throw err;
      }
      const nextExpiry = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
      d.expiresAt = nextExpiry;
      if (d.status === 'expired') {
        assertTransition('expired', 'published');
        d.status = 'published';
      }
      return d;
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

export default router;
