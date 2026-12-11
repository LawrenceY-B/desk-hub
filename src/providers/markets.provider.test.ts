import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import type { GseStockList, MarketsProviderDeps, MarketsSection } from '@/types/markets.js';
import { createMarketsProvider } from './markets.provider.js';

const list: GseStockList = {
  date: '2026-12-10',
  stocks: [{ symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 }],
};
const now = new Date('2026-12-11T10:00:00.000Z');

const deps: MarketsProviderDeps = {
  fetchGseStocks: async () => list,
  getWatchlist: async () => ({ tickers: ['MTNGH', 'GCB'] }),
};

describe('markets provider', () => {
  test('fetch stores the stock list with the saved watchlist, dated by the trading day', async () => {
    const provider = createMarketsProvider(deps);
    assert.deepEqual(await provider.fetch(), {
      data: { stocks: list, watchlist: ['MTNGH', 'GCB'] },
      asOf: '2026-12-10T00:00:00.000Z',
    });
  });

  test('a failed stock fetch fails the whole run, so the cache keeps its old data', async () => {
    const provider = createMarketsProvider({ ...deps, fetchGseStocks: async () => Promise.reject(new Error('down')) });
    await assert.rejects(provider.fetch(), /down/);
  });

  test('runs straight away when nothing is cached yet', () => {
    const provider = createMarketsProvider(deps);
    assert.equal(provider.nextRunAt(createEmptyEntry<MarketsSection>('mkt', now), now), now);
  });

  test('otherwise waits for the next slot', () => {
    const provider = createMarketsProvider(deps);
    const entry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: list, watchlist: [] } };
    assert.equal(provider.nextRunAt(entry, now).toISOString(), '2026-12-11T13:00:00.000Z');
  });
});
