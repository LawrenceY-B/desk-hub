import type { RequestHandler } from 'express';
import { findSession } from '@/services/session.service.js';
import { ApiError } from '@/utils/errors.js';
import { SESSION_COOKIE } from '@/utils/session-cookie.js';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || !(await findSession(token, new Date()))) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Not logged in');
  }
  next();
};
