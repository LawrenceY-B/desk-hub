import type { Aggregator } from '@/types/aggregator.js';

export interface GseStock {
  symbol: string;
  name: string | null;
  board: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  volume: number | null;
}

export interface GseStockList {
  date: string;
  stocks: GseStock[];
}

export interface GseIndex {
  value: number | null;
  change: number | null;
  changePercent: number | null;
}

export interface GseMarket {
  date: string;
  gseCI: GseIndex;
  gseFSI: GseIndex;
}

export type TBillTenor = 91 | 182 | 364;

export interface TBillRate {
  tenor: TBillTenor;
  auctionDate: string;
  interestRate: number | null;
  discountRate: number | null;
}

export interface MarketsSection {
  stocks: GseStockList;
  watchlist: string[];
  market: GseMarket;
  tbills: TBillRate[];
}

export interface MarketsProviderDeps {
  fetchGseStocks: () => Promise<GseStockList>;
  fetchGseMarket: () => Promise<GseMarket>;
  fetchTBills: () => Promise<TBillRate[]>;
  getWatchlist: () => Promise<{ tickers: string[] }>;
}

export interface MarketsScheduleInput {
  now: Date;
  consecutiveFailures: number;
  retryAt: Date | null;
}

export interface StockList {
  date: string;
  stale: boolean;
  stocks: GseStock[];
}

export interface MarketsDeps {
  aggregator: Pick<Aggregator, 'getEntry'>;
  now: () => Date;
  onWatchlistChanged: () => void;
}

export interface Watchlist {
  tickers: string[];
  updatedAt: string | null;
}

export interface WatchlistRecord {
  _id: string;
  tickers: string[];
  updatedAt: string;
}

export type SaveWatchlistResult =
  | { ok: true; watchlist: Watchlist }
  | { ok: false; reason: 'unknown-tickers'; tickers: string[] }
  | { ok: false; reason: 'stocks-unavailable' };
