import type { MarketsSection, StockList } from '@/types/markets.js';
import type { CacheEntry } from '@/types/section.js';

export function toStockList(entry: CacheEntry<unknown> | undefined): StockList | null {
  const data = entry?.data as MarketsSection | null | undefined;
  if (!entry || !data) return null;

  return { date: data.stocks.date, stale: entry.stale, stocks: data.stocks.stocks };
}
