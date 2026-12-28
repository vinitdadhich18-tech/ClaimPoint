import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { resetMockDb, insertDoc } from '../src/repositories/store.js';
import { hashPassword, signAuthToken } from '../src/services/auth.service.js';
import { userIdFromEmail } from '../src/services/otp.service.js';
import app, { shouldUpgradeInsecureRequests } from '../src/app.js';

describe('Phase 5 — Security & End-to-End Journey Tests', () => {
  beforeEach(() => {
    process.env.USE_MOCK_DB = 'true';
    process.env.JWT_SECRET = 'phase5-super-secret-jwt-key-12345';
    process.env.OTP_PEPPER = 'phase5-otp-pepper';
    process.env.CODE_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
    process.env.ALLOWED_EMAIL_DOMAINS = 'example.edu';
    process.env.MAIL_DRIVER = 'console';
    resetMockDb();
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const routes = [
      ['get', '/api/v1/auth/me'],
      ['get', '/api/v1/reports/mine'],
      ['post', '/api/v1/reports'],
      ['get', '/api/v1/claims/mine'],
      ['get', '/api/v1/notifications'],
      ['get', '/api/v1/admin/reports'],
      ['get', '/api/v1/admin/audit'],
      ['get', '/api/v1/admin/analytics'],
    ];

    for (const [method, path] of routes) {
      const res = await request(app)[method](path);
      expect(res.status).toBe(401);
    }
  });

  it('rejects cross-origin state-changing requests (CSRF Origin check)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.attacker.com')
      .send({ email: 'a@example.edu', password: 'Password@123' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ORIGIN');
  });

  it('includes Helmet security headers on responses', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toContain('blob:');
    expect(res.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });

  it('enables upgrade-insecure-requests in production when APP_BASE_URL is https or unset', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevBase = process.env.APP_BASE_URL;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.APP_BASE_URL;
      expect(shouldUpgradeInsecureRequests()).toBe(true);

      process.env.APP_BASE_URL = 'https://claimpoint.example.edu';
      expect(shouldUpgradeInsecureRequests()).toBe(true);

      process.env.APP_BASE_URL = 'http://192.168.1.35:8080';
      expect(shouldUpgradeInsecureRequests()).toBe(false);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevBase === undefined) delete process.env.APP_BASE_URL;
      else process.env.APP_BASE_URL = prevBase;
    }
  });

  it('completes the full ClaimPoint journey: report -> approve -> receive -> claim -> approve -> OTP -> confirm -> returned', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';

    // Seed verified finder, claimant, and admin
    const finderId = userIdFromEmail('finder@example.edu');
    const claimantId = userIdFromEmail('claimant@example.edu');
    const adminId = userIdFromEmail('admin@example.edu');

    await insertDoc(db, {
      _id: finderId,
      type: 'user',
      name: 'Finder',
      email: 'finder@example.edu',
      passwordHash: await hashPassword('FinderPass@123'),
      role: 'student',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: claimantId,
      type: 'user',
      name: 'Claimant',
      email: 'claimant@example.edu',
      passwordHash: await hashPassword('ClaimantPass@123'),
      role: 'student',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: adminId,
      type: 'user',
      name: 'Super Admin',
      email: 'admin@example.edu',
      passwordHash: await hashPassword('AdminPass@123'),
      role: 'super_admin',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });

    const finderToken = signAuthToken({ userId: finderId, role: 'student', emailVerified: true, sessionVersion: 1 });
    const claimantToken = signAuthToken({ userId: claimantId, role: 'student', emailVerified: true, sessionVersion: 1 });
    const adminToken = signAuthToken({ userId: adminId, role: 'super_admin', emailVerified: true, sessionVersion: 1, adminOtpVerified: true });

    // 1. Finder submits Found report
    const repRes = await request(app)
      .post('/api/v1/reports')
      .set('Cookie', [`claimpoint_token=${finderToken}`])
      .send({
        kind: 'found',
        itemName: 'Silver Watch',
        category: 'Accessories',
        description: 'Found near library',
        locationId: 'loc-library',
        eventDate: '2026-12-26',
        privateDetails: 'Engraved initials AK',
      });
    expect(repRes.status).toBe(201);
    const reportId = repRes.body.data._id;

    // 2. Admin approves report
    const appRes = await request(app)
      .post(`/api/v1/admin/reports/${reportId}/approve`)
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({});
    expect(appRes.status).toBe(200);

    // 3. Admin records physical receipt at office
    const recRes = await request(app)
      .post(`/api/v1/admin/reports/${reportId}/receive`)
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ storageRef: 'BIN-A12' });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.custody).toBe('stored');

    // 4. Claimant submits claim
    const claimRes = await request(app)
      .post(`/api/v1/reports/${reportId}/claims`)
      .set('Cookie', [`claimpoint_token=${claimantToken}`])
      .send({
        explanation: 'I lost my silver watch in the library yesterday.',
        answers: {
          whenLost: 'Yesterday afternoon',
          whereLost: 'Central Library',
          distinguishingFeatures: 'Engraved initials AK on the back',
        },
      });
    expect(claimRes.status).toBe(201);
    const claimId = claimRes.body.data._id;

    // 5. Admin approves claim
    const claimAppRes = await request(app)
      .post(`/api/v1/admin/claims/${claimId}/approve`)
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ reason: 'Initials match' });
    expect(claimAppRes.status).toBe(200);

    // 6. Claimant retrieves collection OTP
    const codeRes = await request(app)
      .get(`/api/v1/claims/${claimId}/collection-code`)
      .set('Cookie', [`claimpoint_token=${claimantToken}`]);
    expect(codeRes.status).toBe(200);
    const code = codeRes.body.data.code;
    expect(code).toHaveLength(6);

    // 7. Admin verifies OTP (item is NOT returned yet)
    const verifyRes = await request(app)
      .post(`/api/v1/admin/handovers/${claimId}/verify-otp`)
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ code });
    expect(verifyRes.status).toBe(200);

    // 8. Admin confirms physical handover -> Returned
    const confirmRes = await request(app)
      .post(`/api/v1/admin/handovers/${claimId}/confirm`)
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ acknowledged: true });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('returned');
  });
});
