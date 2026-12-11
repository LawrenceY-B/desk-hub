import { z } from 'zod';
import { env } from '@/config/env.js';
import type { GseMarket, GseStockList, TBillRate, TBillTenor } from '@/types/markets.js';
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

const IndexSchema = z.object({ value: nullableNumber, change: nullableNumber, changePercent: nullableNumber });

const MarketResponse = z.object({
  success: z.literal(true),
  data: z.object({ date: z.string(), gseCI: IndexSchema, gseFSI: IndexSchema }),
});

// The API stores each auction with its date in `days` ("30 Nov 2026") and its rates as strings.
const TBillsResponse = z.object({
  success: z.literal(true),
  data: z.array(
    z.object({
      securityType: z.string(),
      days: z.string(),
      interestRate: z.string().nullable(),
      discountRate: z.string().nullable(),
    }),
  ),
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

export async function fetchGseMarket(): Promise<GseMarket> {
  const body = MarketResponse.safeParse(await treasuryBillsGet('/api/gse/market'));
  if (!body.success) throw new Error(`treasury-bills API returned an unexpected shape for /api/gse/market: ${body.error.message}`);

  return body.data.data;
}

export async function fetchTBills(): Promise<TBillRate[]> {
  const body = TBillsResponse.safeParse(await treasuryBillsGet('/api/get-all-tbill'));
  if (!body.success) throw new Error(`treasury-bills API returned an unexpected shape for /api/get-all-tbill: ${body.error.message}`);

  const rates: TBillRate[] = [];
  for (const row of body.data.data) {
    const tenor = parseTenor(row.securityType);
    const auctionDate = parseAuctionDate(row.days);
    if (tenor === null || auctionDate === null) continue;
    rates.push({ tenor, auctionDate, interestRate: parseRate(row.interestRate), discountRate: parseRate(row.discountRate) });
  }
  return rates.sort((a, b) => a.auctionDate.localeCompare(b.auctionDate) || a.tenor - b.tenor);
}

function parseTenor(securityType: string): TBillTenor | null {
  const days = Number(/^(\d+) DAY BILL$/i.exec(securityType.trim())?.[1]);
  return days === 91 || days === 182 || days === 364 ? days : null;
}

function parseAuctionDate(text: string): string | null {
  const match = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec(text.trim());
  const month = match ? MONTHS.indexOf(match[2]!) : -1;
  if (!match || month === -1) return null;
  return `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[1]!.padStart(2, '0')}`;
}

function parseRate(text: string | null): number | null {
  const rate = text === null || text.trim() === '' ? NaN : Number(text);
  return Number.isFinite(rate) ? rate : null;
}
