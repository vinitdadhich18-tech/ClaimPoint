import { Router } from 'express';
import { getDoc, findWithBookmark, updateWithConflictRetry } from '../repositories/store.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

router.use(
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    return u && u.accountStatus === 'active' ? u.sessionVersion : null;
  })
);

router.get('/', async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), {
      selector: { type: 'notification', userId: req.user.sub },
      sort: [{ createdAt: 'desc' }],
      limit: 30,
    });
    res.status(200).json({ data: result.docs, meta: { bookmark: result.bookmark } });
  } catch (err) {
    next(err);
  }
});

router.get('/unread-count', async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), {
      selector: { type: 'notification', userId: req.user.sub, readAt: null },
      limit: 100,
    });
    res.status(200).json({ data: { count: result.docs.length }, meta: null });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/read', async (req, res, next) => {
  try {
    const updated = await updateWithConflictRetry(db(), req.params.id, (n) => {
      if (n.userId !== req.user.sub) {
        const err = new Error('Not found');
        err.statusCode = 404;
        throw err;
      }
      return { ...n, readAt: n.readAt || new Date().toISOString() };
    });
    res.status(200).json({ data: updated, meta: null });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', async (req, res, next) => {
  try {
    const result = await findWithBookmark(db(), {
      selector: { type: 'notification', userId: req.user.sub, readAt: null },
      limit: 100,
    });
    const now = new Date().toISOString();
    for (const n of result.docs) {
      await updateWithConflictRetry(db(), n._id, (d) => ({ ...d, readAt: now }));
    }
    res.status(200).json({ data: { marked: result.docs.length }, meta: null });
  } catch (err) {
    next(err);
  }
});

export default router;
