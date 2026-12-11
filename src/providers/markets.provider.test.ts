import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import type { GseStockList, MarketsSection } from '@/types/markets.js';
import { createMarketsProvider } from './markets.provider.js';

const list: GseStockList = {
  date: '2026-12-10',
  stocks: [{ symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 }],
};
const now = new Date('2026-12-11T10:00:00.000Z');

describe('markets provider', () => {
  test('fetch returns the stock list, dated by the trading day', async () => {
    const provider = createMarketsProvider({ fetchGseStocks: async () => list });
    assert.deepEqual(await provider.fetch(), { data: { stocks: list }, asOf: '2026-12-10T00:00:00.000Z' });
  });

  test('runs straight away when nothing is cached yet', () => {
    const provider = createMarketsProvider({ fetchGseStocks: async () => list });
    assert.equal(provider.nextRunAt(createEmptyEntry<MarketsSection>('mkt', now), now), now);
  });

  test('otherwise waits for the next slot', () => {
    const provider = createMarketsProvider({ fetchGseStocks: async () => list });
    const entry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: list } };
    assert.equal(provider.nextRunAt(entry, now).toISOString(), '2026-12-11T13:00:00.000Z');
  });
});
