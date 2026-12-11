import type { RequestHandler } from 'express';
import { toStockList } from '@/services/markets.service.js';
import type { MarketsDeps } from '@/types/markets.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

export function createStocksController(deps: MarketsDeps): RequestHandler {
  return (_req, res) => {
    const list = toStockList(deps.aggregator.getEntry('mkt'));
    if (!list) throw new ApiError(503, 'MARKETS_UNAVAILABLE', 'Stock prices have not been fetched yet');
    sendSuccess(res, list);
  };
}
