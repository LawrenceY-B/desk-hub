import type { RequestHandler } from 'express';
import { buildWebSnapshot } from '@/services/display.service.js';
import type { DisplayDeps } from '@/types/display.js';
import { sendSuccess } from '@/utils/response.js';

export function createSnapshotController(deps: DisplayDeps): RequestHandler {
  return (_req, res) => {
    sendSuccess(res, buildWebSnapshot(deps.aggregator.getAll(), deps.now()));
  };
}
