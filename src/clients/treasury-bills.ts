import { z } from 'zod';
import { env } from '@/config/env.js';
import type { GseStockList } from '@/types/markets.js';
import { RateLimitError } from '@/utils/errors.js';
import { parseRetryAfter } from '@/utils/retry-after.js';

// The API runs on Render's free tier, which sleeps when idle; waking it can take most of a minute.
const TIMEOUT_MS = 90_000;

const nullableNumber = z.number().nullable();

const StocksResponse = z.object({
  success: z.literal(true),
  data: z.array(
    z.object({
      symbol: z.string().min(1),
      name: z.string().nullable(),
      board: z.string().nullable(),
      price: nullableNumber,
      change: nullableNumber,
      changePercent: nullableNumber,
      volume: nullableNumber,
    }),
  ),
  meta: z.object({ date: z.string() }),
});

export class TreasuryBillsRateLimitError extends RateLimitError {
  constructor(retryAt: Date) {
    super(`treasury-bills API rate limited until ${retryAt.toISOString()}`, retryAt);
    this.name = 'TreasuryBillsRateLimitError';
  }
}

async function treasuryBillsGet(path: string): Promise<unknown> {
  const res = await fetch(`${env.GSE_API_URL.replace(/\/$/, '')}${path}`, {
    headers: { 'User-Agent': env.USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (res.status === 429) throw new TreasuryBillsRateLimitError(parseRetryAfter(res.headers.get('retry-after')));
  if (!res.ok) throw new Error(`treasury-bills API ${res.status} for ${path}`);

  return res.json();
}

export async function fetchGseStocks(): Promise<GseStockList> {
  const body = StocksResponse.safeParse(await treasuryBillsGet('/api/gse/stocks'));
  if (!body.success) throw new Error(`treasury-bills API returned an unexpected shape for /api/gse/stocks: ${body.error.message}`);

  return { date: body.data.meta.date, stocks: body.data.data };
}
