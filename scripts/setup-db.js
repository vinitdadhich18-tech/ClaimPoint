import 'dotenv/config';
import { getCloudantSetupClient } from '../backend/src/integrations/cloudant/client.js';

const MAIN_DB = process.env.CLOUDANT_DB || 'claimpoint';
const AUDIT_DB = process.env.CLOUDANT_AUDIT_DB || 'claimpoint_audit';

const INDEXES = [
  { name: 'idx-reports-admin-all', fields: [{ type: 'desc' }, { createdAt: 'desc' }] },
  { name: 'idx-reports-admin-status', fields: [{ type: 'desc' }, { status: 'desc' }, { createdAt: 'desc' }] },
  { name: 'idx-reports-published', fields: ['type', 'status', 'kind', 'createdAt'] },
  { name: 'idx-reports-category', fields: ['type', 'status', 'category', 'createdAt'] },
  { name: 'idx-reports-reporter', fields: ['type', 'reporterId', 'createdAt'] },
  { name: 'idx-reports-expiry', fields: ['type', 'status', 'expiresAt'] },
  { name: 'idx-claims-report', fields: ['type', 'reportId', 'createdAt'] },
  { name: 'idx-claims-claimant', fields: ['type', 'claimantId', 'createdAt'] },
  { name: 'idx-messages-claim', fields: ['type', 'claimId', 'createdAt'] },
  { name: 'idx-notifications-user', fields: ['type', 'userId', 'createdAt'] },
];

const DEFAULT_SETTINGS = {
  _id: 'settings:app',
  type: 'settings',
  schemaVersion: 1,
  categories: [
    'ID & Cards',
    'Electronics',
    'Wallets & Bags',
    'Books & Stationery',
    'Accessories',
    'Other Items',
  ],
  locations: [
    { id: 'loc-library', name: 'PLACEHOLDER: Central Library' },
    { id: 'loc-cafeteria', name: 'PLACEHOLDER: Main Cafeteria' },
    { id: 'loc-admin', name: 'PLACEHOLDER: Admin Block' },
  ],
  office: {
    name: 'PLACEHOLDER: Campus Lost & Found Office',
    hours: 'PLACEHOLDER: Mon-Fri 09:00-17:00',
  },
  reportDays: 60,
  holdingDays: 30,
  otpHours: 48,
};

async function ensureDb(client, dbName) {
  try {
    await client.putDatabase({ db: dbName });
    console.log(`Created database: ${dbName}`);
  } catch (err) {
    if (err?.status === 412) {
      console.log(`Database already exists: ${dbName}`);
    } else {
      throw err;
    }
  }
}

async function main() {
  const client = getCloudantSetupClient();
  if (!client) {
    console.error('Missing CLOUDANT_URL or CLOUDANT_SETUP_APIKEY in environment.');
    process.exit(1);
  }

  await ensureDb(client, MAIN_DB);
  await ensureDb(client, AUDIT_DB);

  for (const idx of INDEXES) {
    await client.postIndex({
      db: MAIN_DB,
      ddoc: idx.name,
      name: idx.name,
      index: { fields: idx.fields },
      type: 'json',
    });
    console.log(`Ensured index: ${idx.name}`);
  }

  await client.postIndex({
    db: AUDIT_DB,
    ddoc: 'idx-audit-all',
    name: 'idx-audit-all',
    index: { fields: [{ type: 'desc' }, { createdAt: 'desc' }] },
    type: 'json',
  });
  console.log('Ensured index: idx-audit-all on audit DB');

  try {
    await client.getDocument({ db: MAIN_DB, docId: 'settings:app' });
    console.log('settings:app already exists (skipped).');
  } catch (err) {
    if (err?.status === 404) {
      const now = new Date().toISOString();
      await client.postDocument({
        db: MAIN_DB,
        document: { ...DEFAULT_SETTINGS, createdAt: now, updatedAt: now },
      });
      console.log('Seeded settings:app.');
    } else {
      throw err;
    }
  }
}

main().catch((err) => {
  console.error('setup-db failed:', err.message);
  process.exit(1);
});
