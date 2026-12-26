import 'dotenv/config';
import { getDoc, insertDoc } from '../backend/src/repositories/store.js';
import { hashPassword } from '../backend/src/services/auth.service.js';
import { normalizeEmail, userIdFromEmail } from '../backend/src/services/otp.service.js';

async function main() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_INITIAL_PASSWORD;

  if (!email || !password) {
    console.error('ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD must be set.');
    process.exit(1);
  }

  const db = process.env.CLOUDANT_DB || 'claimpoint';
  const userId = userIdFromEmail(email);
  const existing = await getDoc(db, userId);

  if (existing) {
    console.log('Super Admin account already exists.');
    return;
  }

  const passwordHash = await hashPassword(password);
  await insertDoc(db, {
    _id: userId,
    type: 'user',
    name: 'Campus Super Admin',
    email,
    passwordHash,
    role: 'super_admin',
    emailVerified: true,
    accountStatus: 'active',
    suspendedUntil: null,
    sessionVersion: 1,
  });

  console.log('Seeded Super Admin account. Change password or remove ADMIN_INITIAL_PASSWORD.');
}

main().catch((err) => {
  console.error('seed-admin failed:', err.message);
  process.exit(1);
});
