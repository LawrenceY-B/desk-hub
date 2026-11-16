import { env } from '@/config/env.js';
import type { NewSession } from '@/types/session.js';
import { verifyPassword } from './password.service.js';
import { createSession } from './session.service.js';

export async function login(password: string, now: Date): Promise<NewSession | null> {
  if (!(await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) return null;
  return createSession(now);
}
