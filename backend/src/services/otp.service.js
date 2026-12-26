import crypto from 'node:crypto';
import { getDoc, insertDoc, updateWithConflictRetry } from '../repositories/store.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function userIdFromEmail(email) {
  const norm = normalizeEmail(email);
  const hash = crypto.createHash('sha256').update(norm).digest('hex');
  return `user:${hash}`;
}

export function isAllowedDomain(email, allowedEnv = process.env.ALLOWED_EMAIL_DOMAINS || 'example.edu') {
  const norm = normalizeEmail(email);
  const parts = norm.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const domain = parts[1];
  const allowed = allowedEnv
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(domain);
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(code, pepper = process.env.OTP_PEPPER) {
  if (!pepper) throw new Error('OTP_PEPPER is required');
  return crypto.createHmac('sha256', pepper).update(String(code)).digest('hex');
}

export async function createOtp(purpose, userId, { cooldownMs = 60_000 } = {}) {
  const db = process.env.CLOUDANT_DB || 'claimpoint';
  const otpId = `otp:${purpose}:${userId}`;
  const code = generateOtpCode();
  const codeHash = hashOtp(code);
  const now = Date.now();
  const expiresAt = new Date(now + OTP_TTL_MS).toISOString();

  const existing = await getDoc(db, otpId);
  if (existing) {
    await updateWithConflictRetry(db, otpId, (doc) => {
      if (doc.lastSentAt && now - new Date(doc.lastSentAt).getTime() < cooldownMs) {
        const err = new Error('Please wait before requesting another verification code');
        err.statusCode = 429;
        err.code = 'OTP_COOLDOWN';
        throw err;
      }
      return {
        ...doc,
        codeHash,
        expiresAt,
        lastSentAt: new Date(now).toISOString(),
        attempts: 0,
        consumedAt: null,
      };
    });
  } else {
    await insertDoc(db, {
      _id: otpId,
      type: 'otp',
      purpose,
      userId,
      codeHash,
      expiresAt,
      lastSentAt: new Date(now).toISOString(),
      attempts: 0,
      consumedAt: null,
    });
  }

  return { code, expiresAt };
}

export async function verifyAndConsumeOtp(purpose, userId, code) {
  const db = process.env.CLOUDANT_DB || 'claimpoint';
  const otpId = `otp:${purpose}:${userId}`;
  const incomingHash = hashOtp(code);

  const doc = await getDoc(db, otpId);
  if (!doc || doc.consumedAt) {
    return { ok: false, reason: 'OTP is invalid or already used' };
  }
  if (new Date(doc.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'OTP has expired' };
  }
  if ((doc.attempts || 0) >= MAX_ATTEMPTS) {
    return { ok: false, reason: 'Maximum OTP attempts exceeded' };
  }

  if (doc.codeHash !== incomingHash) {
    await updateWithConflictRetry(db, otpId, (d) => ({
      ...d,
      attempts: (d.attempts || 0) + 1,
    }));
    return { ok: false, reason: 'Invalid OTP code' };
  }

  await updateWithConflictRetry(db, otpId, (d) => {
    if (d.consumedAt) {
      const err = new Error('OTP already consumed');
      err.statusCode = 409;
      throw err;
    }
    return { ...d, consumedAt: new Date().toISOString() };
  });

  return { ok: true };
}
