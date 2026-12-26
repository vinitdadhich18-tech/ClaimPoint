import { getCloudantClient } from '../../integrations/cloudant/client.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withBackoff(fn, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const status = err?.status || err?.code;
      const isRetryable = status === 429 || status === 503 || status === 'ECONNRESET';
      if (!isRetryable || attempt >= maxRetries) {
        throw err;
      }
      const delay = Math.min(200 * 2 ** attempt, 2000);
      attempt += 1;
      await sleep(delay);
    }
  }
}

export async function getDoc(db, docId) {
  const client = getCloudantClient();
  if (!client) throw new Error('Cloudant client is not configured');

  try {
    const res = await withBackoff(() =>
      client.getDocument({ db, docId })
    );
    return res.result;
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export async function insertDoc(db, document) {
  const client = getCloudantClient();
  if (!client) throw new Error('Cloudant client is not configured');

  const now = new Date().toISOString();
  const docToSave = {
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    ...document,
  };

  const res = await withBackoff(() =>
    client.postDocument({ db, document: docToSave })
  );
  return { ...docToSave, _id: res.result.id, _rev: res.result.rev };
}

export async function updateWithConflictRetry(
  db,
  docId,
  mutator,
  maxRetries = 3
) {
  const client = getCloudantClient();
  if (!client) throw new Error('Cloudant client is not configured');

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const current = await getDoc(db, docId);
    if (!current) {
      const err = new Error(`Document ${docId} not found`);
      err.statusCode = 404;
      throw err;
    }

    const updated = await mutator({ ...current });
    updated.updatedAt = new Date().toISOString();

    try {
      const res = await withBackoff(() =>
        client.putDocument({ db, docId, document: updated })
      );
      return { ...updated, _rev: res.result.rev };
    } catch (err) {
      if (err?.status === 409 && attempt < maxRetries) {
        continue;
      }
      throw err;
    }
  }
}

export async function findWithBookmark(
  db,
  { selector, sort, limit = 20, bookmark, fields }
) {
  const client = getCloudantClient();
  if (!client) throw new Error('Cloudant client is not configured');

  const res = await withBackoff(() =>
    client.postFind({
      db,
      selector,
      sort,
      limit,
      bookmark,
      fields,
    })
  );

  return {
    docs: res.result.docs || [],
    bookmark: res.result.bookmark || null,
  };
}
