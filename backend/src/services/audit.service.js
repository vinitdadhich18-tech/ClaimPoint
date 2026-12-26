import crypto from 'node:crypto';
import { insertDoc } from '../repositories/store.js';

export async function recordAudit({
  adminId,
  action,
  targetType,
  targetId,
  reason = '',
  meta = {},
}) {
  const auditDb = process.env.CLOUDANT_AUDIT_DB || 'claimpoint_audit';
  const now = new Date().toISOString();
  return insertDoc(auditDb, {
    _id: `audit:${Date.now()}:${crypto.randomUUID()}`,
    type: 'audit',
    adminId,
    action,
    targetType,
    targetId,
    reason,
    meta,
    createdAt: now,
  });
}
