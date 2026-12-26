import 'dotenv/config';
import crypto from 'node:crypto';
import { getCloudantClient } from '../backend/src/integrations/cloudant/client.js';
import {
  getCosClient,
  putObject,
  getObjectStream,
  deleteObject,
} from '../backend/src/integrations/cos/client.js';

async function checkCloudant() {
  const client = getCloudantClient();
  const db = process.env.CLOUDANT_DB || 'claimpoint';
  if (!client) {
    throw new Error('CLOUDANT_URL or CLOUDANT_APIKEY is not set');
  }

  const docId = `healthcheck:${Date.now()}`;
  const doc = { _id: docId, type: 'healthcheck', createdAt: new Date().toISOString() };

  const created = await client.postDocument({ db, document: doc });
  const fetched = await client.getDocument({ db, docId });
  const updated = await client.putDocument({
    db,
    docId,
    document: { ...fetched.result, updated: true },
  });
  await client.deleteDocument({ db, docId, rev: updated.result.rev });
  console.log('PASS: Cloudant write, read, update, delete');
  return created.result.id;
}

async function checkCos() {
  const cos = getCosClient();
  const bucket = process.env.COS_FILES_BUCKET;
  if (!cos || !bucket) {
    throw new Error('COS_ENDPOINT, COS_APIKEY, COS_INSTANCE_CRN, or COS_FILES_BUCKET is not set');
  }

  const key = `healthcheck/${Date.now()}.txt`;
  const payload = Buffer.from(`claimpoint-check-${Date.now()}`);
  const expectedHash = crypto.createHash('sha256').update(payload).digest('hex');

  await putObject({ bucket, key, body: payload, contentType: 'text/plain' });

  const stream = getObjectStream({ bucket, key });
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  const actualHash = crypto
    .createHash('sha256')
    .update(Buffer.concat(chunks))
    .digest('hex');

  await deleteObject({ bucket, key });

  if (actualHash !== expectedHash) {
    throw new Error('COS checksum mismatch');
  }
  console.log('PASS: COS upload, download, checksum verify, delete');
}

async function main() {
  const cloudantOnly = process.argv.includes('--cloudant-only');
  let failed = false;
  try {
    await checkCloudant();
  } catch (err) {
    console.error('FAIL: Cloudant check ->', err.message);
    failed = true;
  }

  if (!cloudantOnly) {
    try {
      await checkCos();
    } catch (err) {
      console.error('FAIL: COS check ->', err.message);
      failed = true;
    }
  }

  if (failed) process.exit(1);
}

main();
