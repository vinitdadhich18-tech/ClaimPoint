export function claimAccess(user, claim, report) {
  if (!user || !claim) {
    return { allowed: false, role: 'public' };
  }

  if (user.role === 'super_admin' && user.adminOtpVerified) {
    return {
      allowed: true,
      role: 'super_admin',
      canSeeAnswers: true,
      canSeeEvidence: true,
      canSeeThread: true,
      canSeeClaimantIdentity: true,
    };
  }

  if (claim.claimantId === user.sub) {
    return {
      allowed: true,
      role: 'claimant',
      canSeeAnswers: true,
      canSeeEvidence: true,
      canSeeThread: true,
      canSeeClaimantIdentity: true,
    };
  }

  if (report && report.reporterId === user.sub) {
    return {
      allowed: true,
      role: 'finder',
      canSeeAnswers: false,
      canSeeEvidence: false,
      canSeeThread: true,
      canSeeClaimantIdentity: false,
    };
  }

  return { allowed: false, role: 'other' };
}

export function serializeClaimForRole(claim, access) {
  const base = {
    _id: claim._id,
    reportId: claim.reportId,
    status: claim.status,
    createdAt: claim.createdAt,
  };

  if (access.canSeeAnswers) {
    base.explanation = claim.explanation;
    base.answers = claim.answers;
    base.decisionReason = claim.decisionReason || null;
  }
  if (access.canSeeEvidence) {
    base.evidenceFileIds = claim.evidenceFileIds || [];
  }
  if (access.canSeeClaimantIdentity) {
    base.claimantId = claim.claimantId;
  } else {
    base.claimantLabel = 'Claimant';
  }
  return base;
}
