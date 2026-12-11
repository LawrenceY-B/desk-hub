import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { GseStock, MarketsSection } from '@/types/markets.js';
import { toMarketsDisplay } from './markets.display.js';

function stock(symbol: string, price: number | null, changePercent: number | null): GseStock {
  return { symbol, name: null, board: 'Main', price, change: null, changePercent, volume: 0 };
}

const stocks = { date: '2026-12-10', stocks: [stock('GCB', 39.47, 3.87), stock('MTNGH', 6.51, 0.93), stock('TOTAL', 33.67, -3.41)] };

describe('toMarketsDisplay', () => {
  test('lists the watchlist rows in watchlist order with price and change', () => {
    assert.deepEqual(toMarketsDisplay({ stocks, watchlist: ['TOTAL', 'MTNGH'] }), {
      date: '2026-12-10',
      watchlist: [
        { symbol: 'TOTAL', price: 33.67, changePercent: -3.41 },
        { symbol: 'MTNGH', price: 6.51, changePercent: 0.93 },
      ],
    });
  });

  test('leaves out stocks that are not on the watchlist', () => {
    assert.deepEqual(toMarketsDisplay({ stocks, watchlist: [] }).watchlist, []);
  });

  test('a ticker that is no longer trading shows as no data', () => {
    assert.deepEqual(toMarketsDisplay({ stocks, watchlist: ['GONE'] }).watchlist, [{ symbol: 'GONE', price: null, changePercent: null }]);
  });

  test('a cache saved before the watchlist existed shows no rows', () => {
    assert.deepEqual(toMarketsDisplay({ stocks } as MarketsSection).watchlist, []);
  });
});
