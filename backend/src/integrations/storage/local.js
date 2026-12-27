import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

export function getLocalStorageRoot() {
  const configured = process.env.LOCAL_STORAGE_DIR || path.resolve(process.cwd(), 'data/uploads');
  return path.resolve(configured);
}

export function resolveSafeObjectPath(key) {
  const root = getLocalStorageRoot();
  const cleanKey = String(key || '').replace(/^[/\\]+/, '').replace(/:/g, '_');
  const target = path.resolve(root, cleanKey);
  if (!target.startsWith(root + path.sep)) {
    const err = new Error('Invalid storage key (path traversal rejected)');
    err.statusCode = 400;
    err.code = 'INVALID_STORAGE_KEY';
    throw err;
  }
  return target;
}

export async function putObject({ key, body }) {
  const target = resolveSafeObjectPath(key);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, body);
  return { key };
}

export function getObjectStream({ key }) {
  const target = resolveSafeObjectPath(key);
  return fs.createReadStream(target);
}

export async function headObject({ key }) {
  const target = resolveSafeObjectPath(key);
  const stat = await fsp.stat(target);
  return { ContentLength: stat.size, LastModified: stat.mtime };
}

export async function deleteObject({ key }) {
  const target = resolveSafeObjectPath(key);
  await fsp.rm(target, { force: true });
  return { deleted: true };
}

export async function listObjects({ prefix = '' } = {}) {
  const root = getLocalStorageRoot();
  await fsp.mkdir(root, { recursive: true });
  return { Contents: [], Prefix: prefix };
}

export async function checkLocalStorageHealth() {
  try {
    const root = getLocalStorageRoot();
    await fsp.mkdir(root, { recursive: true });
    await fsp.access(root, fs.constants.W_OK | fs.constants.R_OK);
    return { ok: true, provider: 'local' };
  } catch (err) {
    return { ok: false, provider: 'local', reason: err.message };
  }
}
