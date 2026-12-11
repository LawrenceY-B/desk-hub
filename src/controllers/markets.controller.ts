import type { RequestHandler } from 'express';
import { z } from 'zod';
import { toStockList } from '@/services/markets.service.js';
import { getWatchlist, saveWatchlist } from '@/services/watchlist.service.js';
import type { MarketsDeps } from '@/types/markets.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

// The Markets screen's watchlist card has room for five rows.
const WATCHLIST_MAX = 5;

export const WatchlistBody = z
  .object({
    tickers: z
      .array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,12}$/, 'Tickers are 1–12 letters or digits'))
      .max(WATCHLIST_MAX),
  })
  .superRefine((body, ctx) => {
    const duplicates = [...new Set(body.tickers.filter((ticker, i) => body.tickers.indexOf(ticker) !== i))];
    if (duplicates.length > 0) {
      ctx.addIssue({ code: 'custom', message: `Duplicate tickers: ${duplicates.join(', ')}`, path: ['tickers'] });
    }
  });

function unavailable(): ApiError {
  return new ApiError(503, 'MARKETS_UNAVAILABLE', 'Stock prices have not been fetched yet');
}

export function createStocksController(deps: MarketsDeps): RequestHandler {
  return (_req, res) => {
    const list = toStockList(deps.aggregator.getEntry('mkt'));
    if (!list) throw unavailable();
    sendSuccess(res, list);
  };
}

export const getWatchlistController: RequestHandler = async (_req, res) => {
  sendSuccess(res, await getWatchlist());
};

export function createPutWatchlistController(deps: MarketsDeps): RequestHandler {
  return async (req, res) => {
    const body = WatchlistBody.safeParse(req.body);
    if (!body.success) throw new ApiError(400, 'VALIDATION', 'Invalid request body', body.error.issues);

    const list = toStockList(deps.aggregator.getEntry('mkt'));
    const listed = list ? new Set(list.stocks.map((stock) => stock.symbol)) : null;
    const result = await saveWatchlist(body.data.tickers, listed, deps.now());

    if (!result.ok) {
      if (result.reason === 'stocks-unavailable') throw unavailable();
      throw new ApiError(400, 'VALIDATION', 'Invalid request body', [
        { code: 'custom', path: ['tickers'], message: `Not trading on the GSE: ${result.tickers.join(', ')}` },
      ]);
    }
    deps.onWatchlistChanged();
    sendSuccess(res, result.watchlist);
  };
}
