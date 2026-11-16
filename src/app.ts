import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler } from '@/middleware/error.js';
import { createAuthRouter } from '@/routes/auth.routes.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

export function createApp(): express.Express {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    sendSuccess(res, { ok: true });
  });

  app.use('/api/v1/auth', createAuthRouter());

  app.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
