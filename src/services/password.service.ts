import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const PREFIX = 'scrypt';
const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `${PREFIX}:${salt.toString('base64url')}:${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, hashed: string): Promise<boolean> {
  const [prefix, saltBase64, savedBase64] = hashed.split(':');
  if (prefix !== PREFIX || !saltBase64 || !savedBase64) return false;

  const salt = Buffer.from(saltBase64, 'base64url');
  const saved = Buffer.from(savedBase64, 'base64url');
  if (salt.length !== SALT_LENGTH || saved.length !== KEY_LENGTH) return false;

  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return timingSafeEqual(derived, saved);
}