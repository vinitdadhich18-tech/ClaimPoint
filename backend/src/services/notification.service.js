import crypto from 'node:crypto';
import { insertDoc, updateWithConflictRetry } from '../repositories/store.js';
import { sendEmail } from '../integrations/mailer/index.js';
import { logger } from '../utils/logger.js';

export async function notify(userId, event, { title, body, link = '/dashboard', email = null }) {
  const db = process.env.CLOUDANT_DB || 'claimpoint';
  const notifId = `notification:${userId}:${Date.now()}:${crypto.randomBytes(3).toString('hex')}`;

  const doc = await insertDoc(db, {
    _id: notifId,
    type: 'notification',
    userId,
    event,
    title,
    body,
    link,
    readAt: null,
    emailStatus: email ? 'pending' : 'not_required',
    emailAttempts: 0,
  });

  if (email) {
    try {
      await sendEmail({ to: email, subject: title, text: body });
      await updateWithConflictRetry(db, notifId, (n) => ({
        ...n,
        emailStatus: 'sent',
        emailAttempts: (n.emailAttempts || 0) + 1,
      }));
    } catch (err) {
      logger.warn('Notification email failed', { notifId, error: err.message });
      await updateWithConflictRetry(db, notifId, (n) => ({
        ...n,
        emailStatus: 'failed',
        emailAttempts: (n.emailAttempts || 0) + 1,
      }));
    }
  }

  return doc;
}
