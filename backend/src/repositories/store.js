import crypto from 'node:crypto';
import {
  getDoc as cloudantGet,
  insertDoc as cloudantInsert,
  updateWithConflictRetry as cloudantUpdate,
  findWithBookmark as cloudantFind,
} from './cloudant.repository.js';
import { logger } from '../utils/logger.js';

const mockDatabases = new Map();

function getMockDb(dbName) {
  if (!mockDatabases.has(dbName)) {
    mockDatabases.set(dbName, new Map());
  }
  return mockDatabases.get(dbName);
}

export function isMockDbEnabled() {
  if (process.env.NODE_ENV === 'production' && process.env.USE_MOCK_DB === 'true') {
    throw new Error('MOCK database is strictly forbidden when NODE_ENV=production');
  }
  return process.env.USE_MOCK_DB === 'true';
}

export function resetMockDb() {
  mockDatabases.clear();
}

export async function getDoc(db, docId) {
  if (!isMockDbEnabled()) {
    return cloudantGet(db, docId);
  }
  const map = getMockDb(db);
  const doc = map.get(docId);
  return doc ? structuredClone(doc) : null;
}

export async function insertDoc(db, document) {
  if (!isMockDbEnabled()) {
    return cloudantInsert(db, document);
  }
  const map = getMockDb(db);
  const id = document._id || crypto.randomUUID();
  if (map.has(id)) {
    const err = new Error('Document update conflict');
    err.status = 409;
    throw err;
  }
  const now = new Date().toISOString();
  const saved = {
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    ...document,
    _id: id,
    _rev: `1-${crypto.randomBytes(6).toString('hex')}`,
  };
  map.set(id, structuredClone(saved));
  logger.info('MOCK DB insert', { db, docId: id });
  return saved;
}

export async function updateWithConflictRetry(db, docId, mutator) {
  if (!isMockDbEnabled()) {
    return cloudantUpdate(db, docId, mutator);
  }
  const map = getMockDb(db);
  const current = map.get(docId);
  if (!current) {
    const err = new Error(`Document ${docId} not found`);
    err.statusCode = 404;
    throw err;
  }
  const updated = await mutator(structuredClone(current));
  updated.updatedAt = new Date().toISOString();
  const revNum = Number.parseInt((current._rev || '1-0').split('-')[0], 10) + 1;
  updated._rev = `${revNum}-${crypto.randomBytes(6).toString('hex')}`;
  map.set(docId, structuredClone(updated));
  return updated;
}

function matchesSelector(doc, selector) {
  for (const [key, cond] of Object.entries(selector)) {
    const val = doc[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      if ('$eq' in cond && val !== cond.$eq) return false;
      if ('$in' in cond && !cond.$in.includes(val)) return false;
      if ('$gt' in cond && !(val > cond.$gt)) return false;
      if ('$gte' in cond && !(val >= cond.$gte)) return false;
      if ('$lt' in cond && !(val < cond.$lt)) return false;
      if ('$lte' in cond && !(val <= cond.$lte)) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

export async function findWithBookmark(
  db,
  { selector = {}, sort, limit = 20, bookmark, fields }
) {
  if (!isMockDbEnabled()) {
    return cloudantFind(db, { selector, sort, limit, bookmark, fields });
  }
  const map = getMockDb(db);
  let docs = Array.from(map.values()).filter((d) => matchesSelector(d, selector));

  if (Array.isArray(sort) && sort.length > 0) {
    const first = sort[0];
    const [field, dir] = Object.entries(first)[0];
    docs.sort((a, b) => {
      const cmp = String(a[field] || '').localeCompare(String(b[field] || ''));
      return dir === 'desc' ? -cmp : cmp;
    });
  }

  const offset = bookmark ? Number.parseInt(bookmark, 10) || 0 : 0;
  const slice = docs.slice(offset, offset + limit).map((d) => structuredClone(d));
  const nextBookmark = offset + limit < docs.length ? String(offset + limit) : null;
  return { docs: slice, bookmark: nextBookmark };
}
