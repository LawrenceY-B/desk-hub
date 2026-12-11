import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import type { MarketsSection } from '@/types/markets.js';
import { toStockList } from './markets.service.js';

const now = new Date('2026-12-11T10:00:00.000Z');
const stocks = [{ symbol: 'GCB', name: 'Ghana Commercial Bank Limited', board: 'Main', price: 39.47, change: 1.47, changePercent: 3.87, volume: 3243 }];

describe('toStockList', () => {
  test('is null before the first successful fetch', () => {
    assert.equal(toStockList(undefined), null);
    assert.equal(toStockList(createEmptyEntry('mkt', now)), null);
  });

  test('returns the cached stocks with their date and stale flag', () => {
    const entry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: { date: '2026-12-10', stocks } }, stale: true };
    assert.deepEqual(toStockList(entry), { date: '2026-12-10', stale: true, stocks });
  });
});
