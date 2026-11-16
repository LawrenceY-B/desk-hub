import { createHash, randomBytes } from 'node:crypto';
import { SessionModel } from '@/models/session.model.js';
import type { NewSession } from '@/types/session.js';

const TOKEN_PREFIX = 'dhs_';
const MAX_TOKEN_LENGTH = 100;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function generateSessionToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(now: Date): Promise<NewSession> {
  const token = generateSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await SessionModel.create({ tokenHash: hashSessionToken(token), expiresAt });
  return { token, expiresAt };
}

export async function findSession(token: string, now: Date): Promise<boolean> {
  if (!token.startsWith(TOKEN_PREFIX) || token.length > MAX_TOKEN_LENGTH) return false;
  const exists = await SessionModel.exists({ tokenHash: hashSessionToken(token), expiresAt: { $gt: now } });
  return exists !== null;
}

export async function deleteSession(token: string): Promise<void> {
  await SessionModel.deleteOne({ tokenHash: hashSessionToken(token) });
}
