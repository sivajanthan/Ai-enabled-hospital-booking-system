import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LEN = 64;

const COMMON_WEAK_PASSWORDS = new Set([
  'password1234',
  'admin123456!',
  'welcome12345',
  'qwerty123456',
  '123456789012',
  'auracare123!',
]);

/**
 * OWASP-aligned memory-hard scrypt password hashing (zero external native build issues).
 * Stored format: scrypt$<saltHex>$<derivedKeyHex>
 */
export async function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(plainPassword, salt, KEY_LEN, SCRYPT_PARAMS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const [, salt, originalHex] = storedHash.split('$');
  if (!salt || !originalHex) return false;

  const derived = await scryptAsync(plainPassword, salt, KEY_LEN, SCRYPT_PARAMS);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

/**
 * Strong password policy enforcement:
 * - >= 12 characters
 * - Uppercase, lowercase, digit, special char
 * - Not in common breached list
 */
export function validatePasswordStrength(password) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 12) {
    errors.push('Password must be at least 12 characters long.');
  }
  if (!/[A-Z]/.test(password)) errors.push('Must include at least one uppercase letter.');
  if (!/[a-z]/.test(password)) errors.push('Must include at least one lowercase letter.');
  if (!/\d/.test(password)) errors.push('Must include at least one number.');
  if (!/[^A-Za-z0-9]/.test(password)) errors.push('Must include at least one special character.');
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    errors.push('This password is too common and easily guessed.');
  }
  return errors;
}
