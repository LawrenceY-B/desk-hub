import { Router } from 'express';
import { createSnapshotController } from '@/controllers/display.controller.js';
import { requireAuth } from '@/middleware/auth.js';
import type { DisplayDeps } from '@/types/display.js';

export function createDisplayRouter(deps: DisplayDeps): Router {
  const router = Router();

  router.get('/snapshot', requireAuth, createSnapshotController(deps));

  return router;
}
