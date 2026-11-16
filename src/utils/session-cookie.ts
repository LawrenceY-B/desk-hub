import type { CookieOptions } from 'express';
import { env } from '@/config/env.js';

export const SESSION_COOKIE = 'dh_session';

export function sessionCookieOptions(expires?: Date): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    ...(expires && { expires }),
  };
}
