import { CloudantV1 } from '@ibm-cloud/cloudant';
import { IamAuthenticator } from 'ibm-cloud-sdk-core';

let cachedClient = null;

export function getCloudantClient() {
  if (cachedClient) return cachedClient;

  const url = process.env.CLOUDANT_URL;
  const apikey = process.env.CLOUDANT_APIKEY;

  if (!url || !apikey) {
    return null;
  }

  const authenticator = new IamAuthenticator({ apikey });
  const client = CloudantV1.newInstance({ authenticator });
  client.setServiceUrl(url);
  cachedClient = client;
  return cachedClient;
}

export function getCloudantSetupClient() {
  const url = process.env.CLOUDANT_URL;
  const apikey = process.env.CLOUDANT_SETUP_APIKEY;

  if (!url || !apikey) {
    throw new Error('CLOUDANT_URL and CLOUDANT_SETUP_APIKEY are required for database setup');
  }

  const authenticator = new IamAuthenticator({ apikey });
  const client = CloudantV1.newInstance({ authenticator });
  client.setServiceUrl(url);
  return client;
}

export async function checkCloudantHealth(timeoutMs = 3000) {
  const client = getCloudantClient();
  if (!client) {
    return { ok: false, reason: 'Cloudant not configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    await client.getServerInformation();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message || 'Cloudant unreachable' };
  } finally {
    clearTimeout(timer);
  }
}
