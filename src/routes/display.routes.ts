import { Router } from 'express';
import { createPutConfigController, createSnapshotController, getConfigController } from '@/controllers/display.controller.js';
import { requireAuth } from '@/middleware/auth.js';
import type { DisplayDeps } from '@/types/display.js';

export function createDisplayRouter(deps: DisplayDeps): Router {
  const router = Router();

  router.get('/snapshot', requireAuth, createSnapshotController(deps));
  router.get('/config', requireAuth, getConfigController);
  router.put('/config', requireAuth, createPutConfigController(deps));

  return router;
}
