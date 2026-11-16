import type { ErrorRequestHandler } from 'express';
import { env } from '@/config/env.js';
import type { ApiFailure } from '@/types/api.js';
import { ApiError } from '@/utils/errors.js';

// Express's own middleware (e.g. express.json) throws errors with a 4xx `status`, and `expose: true` when the message is safe to show.
function clientErrorStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null || !('status' in err)) return null;
  const { status } = err;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : null;
}

function isExposable(err: unknown): err is Error {
  return err instanceof Error && 'expose' in err && err.expose === true;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const route = `${req.method} ${req.originalUrl}`;
  const clientStatus = clientErrorStatus(err);
  let body: ApiFailure;
  let status: number;

  if (err instanceof ApiError) {
    status = err.status;
    body = { success: false, error: { code: err.code, message: err.message, details: err.details } };
    console.warn(`${route} → ${status} ${err.code}: ${err.message}`);
  } else if (clientStatus !== null) {
    status = clientStatus;
    const message = isExposable(err) ? err.message : 'Bad request';
    body = { success: false, error: { code: 'BAD_REQUEST', message } };
    console.warn(`${route} → ${status} BAD_REQUEST: ${message}`);
  } else {
    status = 500;
    body = { success: false, error: { code: 'INTERNAL', message: 'An unexpected error occurred' } };
    console.error(`${route} → 500`, err);
  }

  if (env.NODE_ENV === 'development' && err instanceof Error) {
    body.error.stack = err.stack;
  }

  res.status(status).json(body);
};
