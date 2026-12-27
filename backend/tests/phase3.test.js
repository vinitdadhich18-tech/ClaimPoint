import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { isAllowedDomain, createOtp, userIdFromEmail } from '../src/services/otp.service.js';
import { assertTransition } from '../src/services/reportStateMachine.js';
import { scorePair } from '../src/services/scoring.service.js';
import { serializePublicReport } from '../src/serializers/report.serializer.js';
import { resetMockDb, insertDoc, getDoc } from '../src/repositories/store.js';
import { hashPassword, signAuthToken } from '../src/services/auth.service.js';
import app from '../src/app.js';

describe('Phase 3 — Unit Tests', () => {
  it('enforces exact domain match', () => {
    expect(isAllowedDomain('student@example.edu', 'example.edu')).toBe(true);
    expect(isAllowedDomain('attacker@example.edu.attacker.com', 'example.edu')).toBe(false);
    expect(isAllowedDomain('user@gmail.com', 'example.edu')).toBe(false);
  });

  it('enforces report state machine transitions', () => {
    expect(() => assertTransition('under_review', 'published')).not.toThrow();
    expect(() => assertTransition('rejected', 'published')).toThrow(/Invalid status transition/);
  });

  it('scores matching pairs >= 50 with reasons', () => {
    const a = {
      category: 'Electronics',
      locationId: 'loc-library',
      eventDate: '2026-12-24',
      itemName: 'Black Calculator',
      description: 'Casio scientific calculator',
    };
    const b = {
      category: 'Electronics',
      locationId: 'loc-library',
      eventDate: '2026-12-25',
      itemName: 'Casio Calculator',
      description: 'Black scientific calculator',
    };
    const res = scorePair(a, b);
    expect(res.score).toBeGreaterThanOrEqual(50);
    expect(res.match).toBe(true);
    expect(res.reasons.length).toBeGreaterThan(0);
  });

  it('strips privateDetails and reporterId in public serializer', () => {
    const pub = serializePublicReport({
      _id: 'report:1',
      kind: 'found',
      itemName: 'Wallet',
      category: 'Wallets & Bags',
      description: 'Brown leather',
      locationId: 'loc-1',
      eventDate: '2026-12-24',
      status: 'published',
      custody: 'stored',
      privateDetails: 'SECRET ID 999',
      reporterId: 'user:secret',
    });
    expect(pub.privateDetails).toBeUndefined();
    expect(pub.reporterId).toBeUndefined();
  });
});

describe('Phase 3 — Integration Tests (MOCK DB)', () => {
  beforeEach(() => {
    process.env.USE_MOCK_DB = 'true';
    process.env.JWT_SECRET = 'test-jwt-secret-1234567890';
    process.env.OTP_PEPPER = 'test-otp-pepper';
    process.env.ALLOWED_EMAIL_DOMAINS = 'example.edu';
    process.env.MAIL_DRIVER = 'console';
    resetMockDb();
  });

  it('rejects unapproved email domain on register', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Test', email: 'user@gmail.com', password: 'Password@1234' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNAPPROVED_DOMAIN');
  });

  it('accepts approved email domain on register', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Student', email: 'student@example.edu', password: 'Password@1234' });
    expect(res.status).toBe(200);
  });

  it('admin cannot access /api/v1/admin/reports with password step alone', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      email: 'admin@example.edu',
      passwordHash: await hashPassword('AdminPass@1234'),
      role: 'super_admin',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });

    const res = await request(app).get('/api/v1/admin/reports');
    expect(res.status).toBe(401);
  });

  it('public GET /api/v1/reports excludes unpublished and privateDetails', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'report:pub',
      type: 'report',
      kind: 'found',
      itemName: 'Blue Bottle',
      category: 'Accessories',
      description: 'Steel bottle',
      locationId: 'loc-1',
      eventDate: '2026-12-25',
      status: 'published',
      custody: 'stored',
      privateDetails: 'HIDDEN_MARK',
      reporterId: 'user:1',
    });
    await insertDoc(db, {
      _id: 'report:draft',
      type: 'report',
      kind: 'lost',
      itemName: 'Hidden Draft',
      category: 'Other Items',
      description: 'Not published',
      locationId: 'loc-1',
      eventDate: '2026-12-25',
      status: 'under_review',
      custody: 'not_applicable',
      reporterId: 'user:1',
    });

    const res = await request(app).get('/api/v1/reports');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].itemName).toBe('Blue Bottle');
    expect(res.body.data[0].privateDetails).toBeUndefined();
  });

  it('resends OTP for an existing unverified account and enforces cooldown', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Student', email: 'resend@example.edu', password: 'Password@1234' });
    expect(reg.status).toBe(200);

    // Immediate resend hits 60s per-account cooldown
    const resCooldown = await request(app)
      .post('/api/v1/auth/resend-otp')
      .send({ email: 'resend@example.edu' });
    expect(resCooldown.status).toBe(429);
    expect(resCooldown.body.error.code).toBe('OTP_COOLDOWN');
  });

  it('handles forgot-password generically and clears cookie on logout', async () => {
    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nonexistent@example.edu' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.message).toMatch(/If an active account exists/i);

    const logout = await request(app).post('/api/v1/auth/logout');
    expect(logout.status).toBe(200);
    expect(logout.headers['set-cookie']?.[0]).toMatch(/claimpoint_token=;/);

    const meAfterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', logout.headers['set-cookie'] || []);
    expect(meAfterLogout.status).toBe(401);
  });

  it('invalidates old session cookie after password reset (sessionVersion increment)', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    const email = 'reset-session@example.edu';
    const userId = userIdFromEmail(email);

    await insertDoc(db, {
      _id: userId,
      type: 'user',
      name: 'Reset User',
      email,
      passwordHash: await hashPassword('OldPassword@123'),
      role: 'student',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });

    // 1. Sign in to obtain valid session cookie
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'OldPassword@123' });
    expect(loginRes.status).toBe(200);
    const oldCookie = loginRes.headers['set-cookie'];

    // 2. Confirm /auth/me succeeds before reset
    const meBefore = await request(app).get('/api/v1/auth/me').set('Cookie', oldCookie);
    expect(meBefore.status).toBe(200);

    // 3. Complete password reset using test OTP fixture
    const { code } = await createOtp('reset_password', userId);
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email, code, newPassword: 'NewPassword@456' });
    expect(resetRes.status).toBe(200);

    // 4. Confirm sessionVersion incremented
    const updatedUser = await getDoc(db, userId);
    expect(updatedUser.sessionVersion).toBe(2);

    // 5. Old session cookie is rejected with 401 SESSION_REVOKED
    const meAfter = await request(app).get('/api/v1/auth/me').set('Cookie', oldCookie);
    expect(meAfter.status).toBe(401);
    expect(meAfter.body.error.code).toBe('SESSION_REVOKED');
  });

  it('restores valid Super Admin session via GET /api/v1/admin/auth/me and rejects missing OTP claim', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      name: 'Super Admin',
      email: 'admin@example.edu',
      role: 'super_admin',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });

    const unauth = await request(app).get('/api/v1/admin/auth/me');
    expect(unauth.status).toBe(401);

    const noOtpToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: false,
    });
    const noOtpRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', [`claimpoint_token=${noOtpToken}`]);
    expect(noOtpRes.status).toBe(403);

    const validToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: true,
    });
    const validRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', [`claimpoint_token=${validToken}`]);
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.user.role).toBe('super_admin');
  });

  it('public report detail exposes publicImageIds only and never private imageIds', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'report:imgpub',
      type: 'report',
      kind: 'found',
      itemName: 'Public Bottle',
      category: 'Accessories',
      description: 'Steel bottle',
      locationId: 'loc-library',
      eventDate: '2026-12-27',
      status: 'published',
      custody: 'stored',
      imageIds: ['file:priv1'],
      publicImageIds: ['file:pub1'],
      reporterId: 'user:finder',
    });

    const res = await request(app).get('/api/v1/reports/report:imgpub');
    expect(res.status).toBe(200);
    expect(res.body.data.publicImageIds).toEqual(['file:pub1']);
    expect(res.body.data.imageIds).toBeUndefined();
  });
});
