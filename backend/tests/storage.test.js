import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  putObject,
  getObjectStream,
  headObject,
  deleteObject,
  checkLocalStorageHealth,
  resolveSafeObjectPath,
} from '../src/integrations/storage/local.js';

describe('Local Storage Adapter', () => {
  let tempDir;

  beforeEach(async () => {
    tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'claimpoint-storage-'));
    process.env.LOCAL_STORAGE_DIR = tempDir;
    process.env.STORAGE_PROVIDER = 'local';
  });

  afterEach(async () => {
    await fsp.rm(tempDir, { recursive: true, force: true });
  });

  it('uploads, streams, stats, and deletes an object', async () => {
    const key = 'reports/report:1/test.webp';
    const body = Buffer.from('webp-binary-data');

    await putObject({ key, body });
    const meta = await headObject({ key });
    expect(meta.ContentLength).toBe(body.length);

    const chunks = [];
    for await (const chunk of getObjectStream({ key })) {
      chunks.push(chunk);
    }
    expect(Buffer.concat(chunks).toString()).toBe('webp-binary-data');

    await deleteObject({ key });
    await expect(headObject({ key })).rejects.toThrow();
  });

  it('rejects path traversal attempts', () => {
    expect(() => resolveSafeObjectPath('../../etc/passwd')).toThrow(/path traversal/i);
  });

  it('passes health check on writable directory', async () => {
    const res = await checkLocalStorageHealth();
    expect(res.ok).toBe(true);
    expect(res.provider).toBe('local');
  });
});
