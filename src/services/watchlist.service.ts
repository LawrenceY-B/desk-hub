import { WatchlistModel } from '@/models/watchlist.model.js';
import type { SaveWatchlistResult, Watchlist } from '@/types/markets.js';

const WATCHLIST_ID = 'watchlist';

export async function getWatchlist(): Promise<Watchlist> {
  const record = await WatchlistModel.findById(WATCHLIST_ID).lean();
  if (!record) return { tickers: [], updatedAt: null };

  return { tickers: record.tickers, updatedAt: record.updatedAt };
}

// Tickers already saved are kept even if they stop trading; only ones being added must be listed today.
export function findUnknownAdded(next: string[], saved: string[], listed: ReadonlySet<string>): string[] {
  const kept = new Set(saved);
  return next.filter((ticker) => !kept.has(ticker) && !listed.has(ticker));
}

export async function saveWatchlist(
  tickers: string[],
  listed: ReadonlySet<string> | null,
  now: Date,
): Promise<SaveWatchlistResult> {
  const saved = (await getWatchlist()).tickers;
  const adding = tickers.some((ticker) => !saved.includes(ticker));

  if (adding) {
    if (!listed) return { ok: false, reason: 'stocks-unavailable' };
    const unknown = findUnknownAdded(tickers, saved, listed);
    if (unknown.length > 0) return { ok: false, reason: 'unknown-tickers', tickers: unknown };
  }

  const watchlist = { tickers, updatedAt: now.toISOString() };
  await WatchlistModel.updateOne({ _id: WATCHLIST_ID }, { $set: watchlist }, { upsert: true, runValidators: true });
  return { ok: true, watchlist };
}
