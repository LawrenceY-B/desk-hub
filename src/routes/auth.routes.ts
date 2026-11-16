import { Router } from 'express';
import { loginController, logoutController, meController } from '@/controllers/auth.controller.js';
import { requireAuth } from '@/middleware/auth.js';
import { createLoginLimiter } from '@/middleware/rate-limit.js';

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', createLoginLimiter(), loginController);
  router.post('/logout', logoutController);
  router.get('/me', requireAuth, meController);

  return router;
}
