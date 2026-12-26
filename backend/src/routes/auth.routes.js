import { Router } from 'express';
import { z } from 'zod';
import { getDoc, insertDoc, updateWithConflictRetry } from '../repositories/store.js';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
} from '../services/auth.service.js';
import {
  normalizeEmail,
  userIdFromEmail,
  isAllowedDomain,
  createOtp,
  verifyAndConsumeOtp,
} from '../services/otp.service.js';
import { sendEmail } from '../integrations/mailer/index.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(10, 'Password must be at least 10 characters'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const verifySchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
});

const resetSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  newPassword: z.string().min(10),
});

function setSessionCookie(res, token) {
  res.cookie('claimpoint_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid registration input', details: parsed.error.issues },
      });
    }

    const email = normalizeEmail(parsed.data.email);
    if (!isAllowedDomain(email)) {
      return res.status(400).json({
        error: { code: 'UNAPPROVED_DOMAIN', message: 'Please use an approved college email domain', details: null },
      });
    }

    const userId = userIdFromEmail(email);
    const existing = await getDoc(db(), userId);

    if (!existing) {
      const passwordHash = await hashPassword(parsed.data.password);
      await insertDoc(db(), {
        _id: userId,
        type: 'user',
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'student',
        emailVerified: false,
        accountStatus: 'active',
        suspendedUntil: null,
        sessionVersion: 1,
      });

      const { code } = await createOtp('verify_email', userId);
      await sendEmail({
        to: email,
        subject: 'Verify your ClaimPoint account',
        text: `Your ClaimPoint verification code is: ${code} (valid for 10 minutes).`,
      });
    }

    return res.status(200).json({
      data: { message: 'If this email is eligible, a verification code has been sent.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify-email', authLimiter, async (req, res, next) => {
  try {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid verification input', details: null },
      });
    }

    const userId = userIdFromEmail(parsed.data.email);
    const check = await verifyAndConsumeOtp('verify_email', userId, parsed.data.code);
    if (!check.ok) {
      return res.status(400).json({
        error: { code: 'INVALID_OTP', message: check.reason, details: null },
      });
    }

    await updateWithConflictRetry(db(), userId, (u) => ({
      ...u,
      emailVerified: true,
    }));

    return res.status(200).json({
      data: { message: 'Email verified successfully. You can now sign in.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/resend-otp', authLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email is required', details: null },
      });
    }

    const userId = userIdFromEmail(email);
    const user = await getDoc(db(), userId);
    if (user && !user.emailVerified) {
      const { code } = await createOtp('verify_email', userId);
      await sendEmail({
        to: email,
        subject: 'Your ClaimPoint verification code',
        text: `Your ClaimPoint verification code is: ${code} (valid for 10 minutes).`,
      });
    }

    return res.status(200).json({
      data: { message: 'If the account exists and is unverified, a new code was sent.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required', details: null },
      });
    }

    const email = normalizeEmail(parsed.data.email);
    const userId = userIdFromEmail(email);
    const user = await getDoc(db(), userId);

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password', details: null },
      });
    }

    if (user.role === 'super_admin') {
      return res.status(403).json({
        error: { code: 'ADMIN_USE_OTP', message: 'Super Admin must sign in via /api/v1/admin/auth/login', details: null },
      });
    }

    if (user.accountStatus !== 'active') {
      return res.status(403).json({
        error: { code: 'ACCOUNT_RESTRICTED', message: `Account is ${user.accountStatus}`, details: null },
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your college email first', details: null },
      });
    }

    const token = signAuthToken({
      userId: user._id,
      role: user.role,
      emailVerified: user.emailVerified,
      sessionVersion: user.sessionVersion,
    });
    setSessionCookie(res, token);

    return res.status(200).json({
      data: { user: { id: user._id, name: user.name, email: user.email, role: user.role } },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('claimpoint_token');
  res.status(200).json({ data: { message: 'Signed out' }, meta: null });
});

router.get(
  '/me',
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    if (!u || u.accountStatus !== 'active') return null;
    return u.sessionVersion;
  }),
  async (req, res) => {
    const user = await getDoc(db(), req.user.sub);
    res.status(200).json({
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
        },
      },
      meta: null,
    });
  }
);

router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const userId = userIdFromEmail(email);
    const user = await getDoc(db(), userId);
    if (user && user.accountStatus === 'active') {
      const { code } = await createOtp('reset_password', userId);
      await sendEmail({
        to: email,
        subject: 'ClaimPoint password reset code',
        text: `Your password reset code is: ${code} (valid for 10 minutes).`,
      });
    }
    res.status(200).json({
      data: { message: 'If an active account exists, a reset code has been sent.' },
      meta: null,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid reset input', details: null },
      });
    }

    const userId = userIdFromEmail(parsed.data.email);
    const check = await verifyAndConsumeOtp('reset_password', userId, parsed.data.code);
    if (!check.ok) {
      return res.status(400).json({
        error: { code: 'INVALID_OTP', message: check.reason, details: null },
      });
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await updateWithConflictRetry(db(), userId, (u) => ({
      ...u,
      passwordHash,
      sessionVersion: (u.sessionVersion || 1) + 1,
    }));

    return res.status(200).json({
      data: { message: 'Password updated. Please sign in again.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
