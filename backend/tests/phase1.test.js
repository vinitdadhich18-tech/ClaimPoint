import { describe, it, expect, vi } from 'vitest';
import { validateEnv } from '../src/config/env.js';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  verifyAuthToken,
} from '../src/services/auth.service.js';
import { requireAuth } from '../src/middleware/auth.middleware.js';
import { redactObject } from '../src/utils/logger.js';
import { getCloudantSetupClient } from '../src/integrations/cloudant/client.js';
import { checkCosHealth } from '../src/integrations/cos/client.js';

describe('Phase 1 — Configuration Validation', () => {
  it('passes with valid configuration', () => {
    const cfg = validateEnv({
      NODE_ENV: 'test',
      PORT: '8080',
      JWT_SECRET: 'a-very-long-secret-key-for-testing',
      OTP_PEPPER: 'test-pepper-123',
      CODE_ENCRYPTION_KEY: 'dGVzdC1rZXktMzItYnl0ZXM=',
    });
    expect(cfg.PORT).toBe(8080);
    expect(cfg.CLOUDANT_DB).toBe('claimpoint');
  });

  it('fails fast with missing variable name when JWT_SECRET is missing', () => {
    expect(() =>
      validateEnv({
        OTP_PEPPER: 'test-pepper-123',
        CODE_ENCRYPTION_KEY: 'dGVzdC1rZXktMzItYnl0ZXM=',
      })
    ).toThrow(/JWT_SECRET/);
  });
});

describe('Phase 1 — Auth Foundations', () => {
  it('hashes and verifies passwords with bcrypt', async () => {
    const hash = await hashPassword('Campus@2026');
    expect(hash).not.toBe('Campus@2026');
    expect(await verifyPassword('Campus@2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies JWT with sessionVersion', () => {
    const secret = 'super-secret-jwt-test-key-12345';
    const token = signAuthToken(
      { userId: 'user:123', role: 'student', emailVerified: true, sessionVersion: 2 },
      secret,
      '1h'
    );
    const decoded = verifyAuthToken(token, secret);
    expect(decoded.sub).toBe('user:123');
    expect(decoded.sessionVersion).toBe(2);
  });

  it('rejects expired tokens', () => {
    const secret = 'super-secret-jwt-test-key-12345';
    const token = signAuthToken(
      { userId: 'user:123', role: 'student', emailVerified: true, sessionVersion: 1 },
      secret,
      '-1s'
    );
    expect(() => verifyAuthToken(token, secret)).toThrow();
  });

  it('rejects mismatched sessionVersion in requireAuth', async () => {
    process.env.JWT_SECRET = 'super-secret-jwt-test-key-12345';
    const token = signAuthToken(
      { userId: 'user:123', role: 'student', emailVerified: true, sessionVersion: 1 },
      process.env.JWT_SECRET,
      '1h'
    );

    const req = { cookies: { claimpoint_token: token } };
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    const next = vi.fn();

    const middleware = requireAuth(async () => 2);
    await middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('Phase 1 — Logger Redaction', () => {
  it('redacts sensitive fields', () => {
    const redacted = redactObject({
      user: 'student@example.edu',
      password: 'secret',
      otp: '123456',
      apikey: 'ibm-key',
    });
    expect(redacted.user).toBe('student@example.edu');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.otp).toBe('[REDACTED]');
    expect(redacted.apikey).toBe('[REDACTED]');
  });
});

describe('Phase 1 — Cloudant Credential Separation', () => {
  it('getCloudantSetupClient fails without CLOUDANT_SETUP_APIKEY even if CLOUDANT_APIKEY is set', () => {
    process.env.CLOUDANT_URL = 'https://example.cloudant.test';
    process.env.CLOUDANT_APIKEY = 'writer-key-only';
    delete process.env.CLOUDANT_SETUP_APIKEY;
    expect(() => getCloudantSetupClient()).toThrow(/CLOUDANT_SETUP_APIKEY/);
  });

  it('checkCosHealth reports COS not configured when env vars are missing', async () => {
    delete process.env.COS_ENDPOINT;
    delete process.env.COS_APIKEY;
    delete process.env.COS_INSTANCE_CRN;
    delete process.env.COS_FILES_BUCKET;
    const res = await checkCosHealth();
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('COS not configured');
  });
});
