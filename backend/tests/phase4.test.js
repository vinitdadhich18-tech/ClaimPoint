import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { claimAccess } from '../src/services/claimAccess.js';
import { encryptCode, decryptCode, maskContactInfo } from '../src/services/crypto.service.js';
import { neutralizeCsvCell } from '../src/routes/adminTools.routes.js';
import { resetMockDb, insertDoc } from '../src/repositories/store.js';
import { signAuthToken } from '../src/services/auth.service.js';
import { createOtp } from '../src/services/otp.service.js';
import { mockObjects } from '../src/routes/file.routes.js';
import app from '../src/app.js';

describe('Phase 4 — Unit Tests', () => {
  it('enforces privacy matrix in claimAccess', () => {
    const report = { _id: 'report:1', reporterId: 'user:finder' };
    const claim = { _id: 'claim:1:user:c1', reportId: 'report:1', claimantId: 'user:c1' };

    expect(claimAccess({ sub: 'user:c1', role: 'student' }, claim, report).canSeeAnswers).toBe(true);
    expect(claimAccess({ sub: 'user:c2', role: 'student' }, claim, report).allowed).toBe(false);
    const finderAccess = claimAccess({ sub: 'user:finder', role: 'student' }, claim, report);
    expect(finderAccess.allowed).toBe(true);
    expect(finderAccess.canSeeAnswers).toBe(false);
    expect(finderAccess.canSeeEvidence).toBe(false);
    expect(finderAccess.canSeeThread).toBe(true);
  });

  it('encrypts and decrypts collection codes with AES-256-GCM', () => {
    process.env.CODE_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    const enc = encryptCode('482910');
    expect(enc).not.toContain('482910');
    expect(decryptCode(enc)).toBe('482910');
  });

  it('masks emails and phone numbers in discussion messages', () => {
    const masked = maskContactInfo('Call me at +91 98765 43210 or test@example.edu');
    expect(masked).not.toContain('98765');
    expect(masked).not.toContain('test@example.edu');
  });

  it('neutralizes CSV formula injection', () => {
    expect(neutralizeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(neutralizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(neutralizeCsvCell('Normal')).toBe('"Normal"');
  });
});

describe('Phase 4 — Integration Tests (MOCK DB)', () => {
  beforeEach(() => {
    process.env.USE_MOCK_DB = 'true';
    process.env.JWT_SECRET = 'test-jwt-secret-1234567890';
    process.env.OTP_PEPPER = 'test-otp-pepper';
    process.env.CODE_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    resetMockDb();
  });

  it('prevents concurrent double approval with 409', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      role: 'super_admin',
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: 'report:r1',
      type: 'report',
      kind: 'found',
      status: 'published',
      custody: 'stored',
      reporterId: 'user:finder',
      approvedClaimId: null,
    });
    await insertDoc(db, {
      _id: 'claim:r1:user:c1',
      type: 'claim',
      reportId: 'report:r1',
      claimantId: 'user:c1',
      status: 'submitted',
    });
    await insertDoc(db, {
      _id: 'claim:r1:user:c2',
      type: 'claim',
      reportId: 'report:r1',
      claimantId: 'user:c2',
      status: 'submitted',
    });

    const adminToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: true,
    });

    const res1 = await request(app)
      .post('/api/v1/admin/claims/claim:r1:user:c1/approve')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ reason: 'Verified' });
    expect(res1.status).toBe(200);

    const res2 = await request(app)
      .post('/api/v1/admin/claims/claim:r1:user:c2/approve')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ reason: 'Second attempt' });
    expect(res2.status).toBe(409);
  });

  it('enforces per-account OTP resend cooldown', async () => {
    await createOtp('verify_email', 'user:cooldown');
    await expect(createOtp('verify_email', 'user:cooldown')).rejects.toThrow(
      /Please wait before requesting another verification code/
    );
  });

  it('redacts found-item photo into public copy while keeping original private', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      role: 'super_admin',
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: 'report:img1',
      type: 'report',
      kind: 'found',
      status: 'under_review',
      reporterId: 'user:finder',
      publicImageIds: [],
    });

    const samplePng = await sharp({
      create: { width: 200, height: 200, channels: 3, background: { r: 220, g: 229, b: 215 } },
    }).png().toBuffer();

    mockObjects.set('reports/report:img1/orig.webp', samplePng);
    await insertDoc(db, {
      _id: 'file:orig1',
      type: 'file',
      ownerId: 'user:finder',
      reportId: 'report:img1',
      purpose: 'report_original',
      bucket: 'mock-bucket',
      objectKey: 'reports/report:img1/orig.webp',
      mime: 'image/webp',
      visibility: 'private',
    });

    const adminToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: true,
    });

    const redactRes = await request(app)
      .post('/api/v1/admin/reports/report:img1/redact')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ fileId: 'file:orig1', regions: [{ x: 10, y: 10, width: 50, height: 30 }] });
    expect(redactRes.status).toBe(201);
    const publicFileId = redactRes.body.data.publicFileId;

    // Original remains private (404 to public)
    const origGet = await request(app).get('/api/v1/files/file:orig1');
    expect(origGet.status).toBe(404);

    // Redacted copy is public (200)
    const pubGet = await request(app).get(`/api/v1/files/${publicFileId}`);
    expect(pubGet.status).toBe(200);
  });

  it('lists admin claims and users without exposing passwordHash or secrets', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      name: 'Admin',
      email: 'admin@example.edu',
      passwordHash: 'SECRET_HASH',
      role: 'super_admin',
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: 'claim:r1:user:c1',
      type: 'claim',
      reportId: 'report:r1',
      claimantId: 'user:c1',
      status: 'submitted',
    });

    const adminToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: true,
    });

    const usersRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', [`claimpoint_token=${adminToken}`]);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data[0].passwordHash).toBeUndefined();

    const claimsRes = await request(app)
      .get('/api/v1/admin/claims')
      .set('Cookie', [`claimpoint_token=${adminToken}`]);
    expect(claimsRes.status).toBe(200);
    expect(claimsRes.body.data).toHaveLength(1);
  });

  it('defines Cloudant Mango index for admin reports and audit sort (type, createdAt desc)', async () => {
    const fs = await import('node:fs/promises');
    const setupSrc = await fs.readFile('../scripts/setup-db.js', 'utf8');
    expect(setupSrc).toContain("{ createdAt: 'desc' }");
    expect(setupSrc).toContain('idx-audit-all');
  });

  it('approves photo without redaction, keeps original private, prevents duplicates, and leaves status unchanged', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:admin',
      type: 'user',
      role: 'super_admin',
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: 'report:noredact',
      type: 'report',
      kind: 'found',
      status: 'under_review',
      custody: 'awaiting_deposit',
      reporterId: 'user:finder',
      publicImageIds: [],
    });

    const samplePng = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 220, g: 229, b: 215 } },
    }).png().toBuffer();

    mockObjects.set('reports/report:noredact/orig.webp', samplePng);
    await insertDoc(db, {
      _id: 'file:orig_nr',
      type: 'file',
      ownerId: 'user:finder',
      reportId: 'report:noredact',
      purpose: 'report_original',
      bucket: 'mock-bucket',
      objectKey: 'reports/report:noredact/orig.webp',
      mime: 'image/webp',
      visibility: 'private',
    });

    const adminToken = signAuthToken({
      userId: 'user:admin',
      role: 'super_admin',
      emailVerified: true,
      sessionVersion: 1,
      adminOtpVerified: true,
    });

    // Requires explicit confirmation
    const unconf = await request(app)
      .post('/api/v1/admin/reports/report:noredact/approve-photo')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ fileId: 'file:orig_nr' });
    expect(unconf.status).toBe(400);

    // Succeeds with confirmed: true
    const ok = await request(app)
      .post('/api/v1/admin/reports/report:noredact/approve-photo')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ fileId: 'file:orig_nr', confirmed: true });
    expect(ok.status).toBe(201);
    const pubId = ok.body.data.publicFileId;

    // Original stays private (404), public copy is accessible (200)
    expect((await request(app).get('/api/v1/files/file:orig_nr')).status).toBe(404);
    expect((await request(app).get(`/api/v1/files/${pubId}`)).status).toBe(200);

    // Duplicate retry rejected with 409
    const dup = await request(app)
      .post('/api/v1/admin/reports/report:noredact/approve-photo')
      .set('Cookie', [`claimpoint_token=${adminToken}`])
      .send({ fileId: 'file:orig_nr', confirmed: true });
    expect(dup.status).toBe(409);

    // Report status & custody unchanged
    const { getDoc } = await import('../src/repositories/store.js');
    const rep = await getDoc(db, 'report:noredact');
    expect(rep.status).toBe('under_review');
    expect(rep.custody).toBe('awaiting_deposit');
  });

  it('rejects claims on lost reports, awaiting_deposit found reports, and duplicate claims', async () => {
    const db = process.env.CLOUDANT_DB || 'claimpoint';
    await insertDoc(db, {
      _id: 'user:claimant1',
      type: 'user',
      role: 'student',
      emailVerified: true,
      accountStatus: 'active',
      sessionVersion: 1,
    });
    await insertDoc(db, {
      _id: 'report:lost1',
      type: 'report',
      kind: 'lost',
      status: 'published',
      custody: 'not_applicable',
      reporterId: 'user:other',
    });
    await insertDoc(db, {
      _id: 'report:awaiting1',
      type: 'report',
      kind: 'found',
      status: 'published',
      custody: 'awaiting_deposit',
      reporterId: 'user:other',
    });
    await insertDoc(db, {
      _id: 'report:stored1',
      type: 'report',
      kind: 'found',
      status: 'published',
      custody: 'stored',
      reporterId: 'user:other',
    });

    const token = signAuthToken({
      userId: 'user:claimant1',
      role: 'student',
      emailVerified: true,
      sessionVersion: 1,
    });

    const payload = {
      explanation: 'This item belongs to me because of my initials.',
      answers: { whenLost: 'Monday', whereLost: 'Library', distinguishingFeatures: 'Initials' },
    };

    const lostRes = await request(app)
      .post('/api/v1/reports/report:lost1/claims')
      .set('Cookie', [`claimpoint_token=${token}`])
      .send(payload);
    expect(lostRes.status).toBe(409);
    expect(lostRes.body.error.code).toBe('CLAIM_NOT_ALLOWED');

    const awaitingRes = await request(app)
      .post('/api/v1/reports/report:awaiting1/claims')
      .set('Cookie', [`claimpoint_token=${token}`])
      .send(payload);
    expect(awaitingRes.status).toBe(409);
    expect(awaitingRes.body.error.code).toBe('CLAIM_NOT_ALLOWED');

    const okRes = await request(app)
      .post('/api/v1/reports/report:stored1/claims')
      .set('Cookie', [`claimpoint_token=${token}`])
      .send(payload);
    expect(okRes.status).toBe(201);

    const dupRes = await request(app)
      .post('/api/v1/reports/report:stored1/claims')
      .set('Cookie', [`claimpoint_token=${token}`])
      .send(payload);
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_CLAIM');
  });
});
