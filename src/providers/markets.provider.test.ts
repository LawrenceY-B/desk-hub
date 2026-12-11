import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import type { GseMarket, GseStockList, MarketsProviderDeps, MarketsSection, TBillRate } from '@/types/markets.js';
import { createMarketsProvider } from './markets.provider.js';

const list: GseStockList = {
  date: '2026-12-10',
  stocks: [{ symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 }],
};
const market: GseMarket = {
  date: '2026-12-10',
  gseCI: { value: 13640.5, change: 107.08, changePercent: 0.79 },
  gseFSI: { value: 6784.25, change: 32.16, changePercent: 0.48 },
};
const tbills: TBillRate[] = [{ tenor: 91, auctionDate: '2026-11-30', interestRate: 4.5406, discountRate: 4.4896 }];
const now = new Date('2026-12-11T10:00:00.000Z');

const deps: MarketsProviderDeps = {
  fetchGseStocks: async () => list,
  fetchGseMarket: async () => market,
  fetchTBills: async () => tbills,
  getWatchlist: async () => ({ tickers: ['MTNGH', 'GCB'] }),
};

describe('markets provider', () => {
  test('fetch stores stocks, indices, T-bills and the saved watchlist, dated by the trading day', async () => {
    const provider = createMarketsProvider(deps);
    assert.deepEqual(await provider.fetch(), {
      data: { stocks: list, market, tbills, watchlist: ['MTNGH', 'GCB'] },
      asOf: '2026-12-10T00:00:00.000Z',
    });
  });

  test('any failed call fails the whole run, so the cache keeps its old data', async () => {
    const down = async () => Promise.reject(new Error('down'));
    for (const failing of [{ fetchGseStocks: down }, { fetchGseMarket: down }, { fetchTBills: down }]) {
      await assert.rejects(createMarketsProvider({ ...deps, ...failing }).fetch(), /down/);
    }
  });

  test('runs straight away when nothing is cached yet', () => {
    const provider = createMarketsProvider(deps);
    assert.equal(provider.nextRunAt(createEmptyEntry<MarketsSection>('mkt', now), now), now);
  });

  test('otherwise waits for the next slot', () => {
    const provider = createMarketsProvider(deps);
    const entry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: list, market, tbills, watchlist: [] } };
    assert.equal(provider.nextRunAt(entry, now).toISOString(), '2026-12-11T13:00:00.000Z');
  });
});
