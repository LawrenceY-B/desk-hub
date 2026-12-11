import { model, Schema } from 'mongoose';
import type { WatchlistRecord } from '@/types/markets.js';

const watchlistSchema = new Schema<WatchlistRecord>({
  _id: { type: String, required: true },
  tickers: { type: [String], required: true },
  updatedAt: { type: String, required: true },
});

export const WatchlistModel = model<WatchlistRecord>('Watchlist', watchlistSchema);
