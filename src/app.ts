import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler } from '@/middleware/error.js';
import { createAuthRouter } from '@/routes/auth.routes.js';
import { createDisplayRouter } from '@/routes/display.routes.js';
import { createMarketsRouter } from '@/routes/markets.routes.js';
import { createTasksRouter } from '@/routes/tasks.routes.js';
import type { AppDeps } from '@/types/api.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    sendSuccess(res, { ok: true });
  });

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/display', createDisplayRouter(deps));
  app.use('/api/v1/markets', createMarketsRouter(deps));
  app.use('/api/v1/tasks', createTasksRouter(deps));

  app.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
