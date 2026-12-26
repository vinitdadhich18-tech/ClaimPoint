import ibmCos from 'ibm-cos-sdk-v2';

let cachedCos = null;

export function getCosClient() {
  if (cachedCos) return cachedCos;

  const endpoint = process.env.COS_ENDPOINT;
  const apiKeyId = process.env.COS_APIKEY;
  const serviceInstanceId = process.env.COS_INSTANCE_CRN;

  if (!endpoint || !apiKeyId || !serviceInstanceId) {
    return null;
  }

  cachedCos = new ibmCos.S3({
    endpoint,
    apiKeyId,
    serviceInstanceId,
    ibmAuthEndpoint: 'https://iam.cloud.ibm.com/identity/token',
    signatureVersion: 'iam',
  });

  return cachedCos;
}

export async function putObject({ bucket, key, body, contentType }) {
  const cos = getCosClient();
  if (!cos) throw new Error('COS client is not configured');

  return cos
    .putObject({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
    .promise();
}

export function getObjectStream({ bucket, key }) {
  const cos = getCosClient();
  if (!cos) throw new Error('COS client is not configured');

  return cos.getObject({ Bucket: bucket, Key: key }).createReadStream();
}

export async function headObject({ bucket, key }) {
  const cos = getCosClient();
  if (!cos) throw new Error('COS client is not configured');

  return cos.headObject({ Bucket: bucket, Key: key }).promise();
}

export async function deleteObject({ bucket, key }) {
  const cos = getCosClient();
  if (!cos) throw new Error('COS client is not configured');

  return cos.deleteObject({ Bucket: bucket, Key: key }).promise();
}

export async function listObjects({ bucket, prefix = '', maxKeys = 100 }) {
  const cos = getCosClient();
  if (!cos) throw new Error('COS client is not configured');

  return cos
    .listObjectsV2({ Bucket: bucket, Prefix: prefix, MaxKeys: maxKeys })
    .promise();
}

export async function checkCosHealth() {
  const cos = getCosClient();
  const bucket = process.env.COS_FILES_BUCKET;
  if (!cos || !bucket) {
    return { ok: false, reason: 'COS not configured' };
  }

  try {
    await cos.headBucket({ Bucket: bucket }).promise();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message || 'COS unreachable' };
  }
}
