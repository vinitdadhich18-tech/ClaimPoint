import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plainText) {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}

export async function verifyPassword(plainText, hash) {
  return bcrypt.compare(plainText, hash);
}

export function signAuthToken(
  { userId, role, emailVerified, sessionVersion, adminOtpVerified = false },
  secret = process.env.JWT_SECRET,
  expiresIn = '7d'
) {
  if (!secret) throw new Error('JWT_SECRET is required');
  return jwt.sign(
    { sub: userId, role, emailVerified, sessionVersion, adminOtpVerified },
    secret,
    { expiresIn }
  );
}

export function verifyAuthToken(token, secret = process.env.JWT_SECRET) {
  if (!secret) throw new Error('JWT_SECRET is required');
  return jwt.verify(token, secret);
}
