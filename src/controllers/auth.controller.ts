import type { RequestHandler } from 'express';
import { z } from 'zod';
import { login } from '@/services/auth.service.js';
import { deleteSession } from '@/services/session.service.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';
import { SESSION_COOKIE, sessionCookieOptions } from '@/utils/session-cookie.js';

const LoginBody = z.object({ password: z.string().min(1).max(200) });

export const loginController: RequestHandler = async (req, res) => {
  const body = LoginBody.safeParse(req.body);
  if (!body.success) throw new ApiError(400, 'VALIDATION', 'Invalid request body', body.error.issues);

  const session = await login(body.data.password, new Date());
  if (!session) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');

  res.cookie(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  sendSuccess(res, { expiresAt: session.expiresAt.toISOString() });
};

export const logoutController: RequestHandler = async (req, res) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token === 'string') await deleteSession(token);

  res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  sendSuccess(res, { loggedOut: true });
};

export const meController: RequestHandler = (_req, res) => {
  sendSuccess(res, { loggedIn: true });
};
