const ALLOWED_TRANSITIONS = {
  under_review: ['published', 'changes_requested', 'rejected'],
  changes_requested: ['under_review', 'rejected'],
  published: ['hidden', 'expired', 'returned', 'resolved'],
  hidden: ['published', 'expired'],
  expired: ['under_review', 'published'],
  rejected: [],
  returned: [],
  resolved: [],
};

export function assertTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) {
    const err = new Error(
      `Invalid status transition from '${fromStatus}' to '${toStatus}'`
    );
    err.statusCode = 409;
    err.code = 'INVALID_STATE_TRANSITION';
    throw err;
  }
}

export function canOwnerEdit(status) {
  return status === 'under_review' || status === 'changes_requested';
}
