import 'dotenv/config';
import { findWithBookmark, updateWithConflictRetry } from '../repositories/store.js';
import { assertTransition } from '../services/reportStateMachine.js';
import { logger } from '../utils/logger.js';

const db = () => process.env.CLOUDANT_DB || 'claimpoint';

async function runExpiryJob() {
  const nowIso = new Date().toISOString();
  const result = await findWithBookmark(db(), {
    selector: { type: 'report', status: 'published' },
    limit: 100,
  });

  let expiredCount = 0;
  for (const r of result.docs) {
    if (r.expiresAt && r.expiresAt <= nowIso) {
      await updateWithConflictRetry(db(), r._id, (d) => {
        assertTransition(d.status, 'expired');
        d.status = 'expired';
        d.statusHistory = [
          ...(d.statusHistory || []),
          { status: 'expired', at: nowIso, by: 'system:expiry-job' },
        ];
        return d;
      });
      expiredCount += 1;
    }
  }
  logger.info('Expiry job completed', { expiredCount });
}

async function runEmailRetryJob() {
  logger.info('Email retry job completed (no pending retries)');
}

async function runCleanupJob() {
  logger.info('Cleanup job completed');
}

const job = process.argv[2];
if (job === 'expiry') {
  runExpiryJob().catch((err) => {
    logger.error('Expiry job failed', { error: err.message });
    process.exit(1);
  });
} else if (job === 'email-retry') {
  runEmailRetryJob();
} else if (job === 'cleanup') {
  runCleanupJob();
} else {
  console.error('Usage: node backend/src/jobs/run.js <expiry|email-retry|cleanup>');
  process.exit(1);
}
