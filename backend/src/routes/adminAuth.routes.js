import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { getDoc } from '../repositories/store.js';
import { verifyPassword, signAuthToken } from '../services/auth.service.js';
import {
  normalizeEmail,
  userIdFromEmail,
  createOtp,
  verifyAndConsumeOtp,
} from '../services/otp.service.js';
import { sendEmail } from '../integrations/mailer/index.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const db = () => process.env.CLOUDANT_DB || 'claimpoint';
const adminLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });

router.post('/login', adminLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const userId = userIdFromEmail(email);
    const user = await getDoc(db(), userId);

    if (
      !user ||
      user.role !== 'super_admin' ||
      !(await verifyPassword(password, user.passwordHash))
    ) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid admin credentials', details: null },
      });
    }

    const { code } = await createOtp('admin_login', userId);
    await sendEmail({
      to: email,
      subject: 'ClaimPoint Super Admin Login OTP',
      text: `Your Super Admin login OTP is: ${code} (valid for 10 minutes).`,
    });

    const challengeToken = jwt.sign(
      { sub: user._id, purpose: 'admin_challenge' },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    res.cookie('claimpoint_admin_challenge', challengeToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 10 * 60 * 1000,
    });

    return res.status(200).json({
      data: { message: 'OTP sent to admin email. Complete verification to start session.' },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/verify-otp', adminLimiter, async (req, res, next) => {
  try {
    const challenge = req.cookies?.claimpoint_admin_challenge;
    const code = String(req.body?.code || '');
    if (!challenge || code.length !== 6) {
      return res.status(401).json({
        error: { code: 'CHALLENGE_REQUIRED', message: 'Admin password step and 6-digit OTP required', details: null },
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(challenge, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        error: { code: 'CHALLENGE_EXPIRED', message: 'Admin login challenge expired', details: null },
      });
    }

    if (decoded.purpose !== 'admin_challenge') {
      return res.status(401).json({
        error: { code: 'INVALID_CHALLENGE', message: 'Invalid admin challenge', details: null },
      });
    }

    const check = await verifyAndConsumeOtp('admin_login', decoded.sub, code);
    if (!check.ok) {
      return res.status(400).json({
        error: { code: 'INVALID_OTP', message: check.reason, details: null },
      });
    }

    const user = await getDoc(db(), decoded.sub);
    const adminToken = signAuthToken(
      {
        userId: user._id,
        role: user.role,
        emailVerified: true,
        sessionVersion: user.sessionVersion,
        adminOtpVerified: true,
      },
      process.env.JWT_SECRET,
      '4h'
    );

    res.clearCookie('claimpoint_admin_challenge');
    res.cookie('claimpoint_token', adminToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 4 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      data: { user: { id: user._id, name: user.name, email: user.email, role: user.role } },
      meta: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/me',
  requireAuth(async (userId) => {
    const u = await getDoc(db(), userId);
    if (!u || u.accountStatus !== 'active') return null;
    return u.sessionVersion;
  }),
  requireRole('super_admin'),
  (req, res, next) => {
    if (!req.user?.adminOtpVerified) {
      return res.status(403).json({
        error: { code: 'ADMIN_OTP_REQUIRED', message: 'Admin OTP verification required', details: null },
      });
    }
    return next();
  },
  async (req, res) => {
    const user = await getDoc(db(), req.user.sub);
    res.status(200).json({
      data: { user: { id: user._id, name: user.name, email: user.email, role: user.role } },
      meta: null,
    });
  }
);

export default router;
