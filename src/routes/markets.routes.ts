import { Router } from 'express';
import {
  createPutWatchlistController,
  createStocksController,
  getWatchlistController,
} from '@/controllers/markets.controller.js';
import { requireAuth } from '@/middleware/auth.js';
import type { MarketsDeps } from '@/types/markets.js';

export function createMarketsRouter(deps: MarketsDeps): Router {
  const router = Router();

  router.get('/stocks', requireAuth, createStocksController(deps));
  router.get('/watchlist', requireAuth, getWatchlistController);
  router.put('/watchlist', requireAuth, createPutWatchlistController(deps));

  return router;
}
