import express from 'express';
import { errorHandler } from '@/middleware/error.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

export function createApp(): express.Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    sendSuccess(res, { ok: true });
  });

  app.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
