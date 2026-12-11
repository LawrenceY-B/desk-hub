import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { GseStock, MarketsSection, TBillRate } from '@/types/markets.js';
import { toMarketsDisplay } from './markets.display.js';

function stock(symbol: string, price: number | null, changePercent: number | null): GseStock {
  return { symbol, name: null, board: 'Main', price, change: null, changePercent, volume: 0 };
}

function bill(tenor: 91 | 182 | 364, auctionDate: string, interestRate: number | null): TBillRate {
  return { tenor, auctionDate, interestRate, discountRate: null };
}

const section: MarketsSection = {
  stocks: { date: '2026-12-10', stocks: [stock('GCB', 39.47, 3.87), stock('MTNGH', 6.51, 0.93), stock('TOTAL', 33.67, -3.41)] },
  watchlist: ['TOTAL', 'MTNGH'],
  market: {
    date: '2026-12-10',
    gseCI: { value: 13640.5, change: 107.08, changePercent: 0.79 },
    gseFSI: { value: 6784.25, change: 32.16, changePercent: 0.48 },
  },
  tbills: [
    bill(364, '2026-11-30', 9.3994),
    bill(91, '2026-11-23', 4.5193),
    bill(91, '2026-11-30', 4.5406),
    bill(182, '2026-11-30', 6.1065),
    bill(182, '2026-11-23', 6.121),
    bill(91, '2026-11-16', 4.5571),
  ],
};

describe('toMarketsDisplay', () => {
  test('the watchlist rows come in watchlist order, with price and change', () => {
    assert.deepEqual(toMarketsDisplay(section).watchlist, [
      { symbol: 'TOTAL', price: 33.67, changePercent: -3.41 },
      { symbol: 'MTNGH', price: 6.51, changePercent: 0.93 },
    ]);
  });

  test('a ticker that is no longer trading shows as no data', () => {
    assert.deepEqual(toMarketsDisplay({ ...section, watchlist: ['GONE'] }).watchlist, [
      { symbol: 'GONE', price: null, changePercent: null },
    ]);
  });

  test('the composite and financial indices carry value and percent change', () => {
    const display = toMarketsDisplay(section);
    assert.deepEqual(display.gseCI, { value: 13640.5, changePercent: 0.79 });
    assert.deepEqual(display.gseFSI, { value: 6784.25, changePercent: 0.48 });
  });

  test('each tenor shows its latest auction and the change from the one before', () => {
    assert.deepEqual(toMarketsDisplay(section).tbills, [
      { tenor: 91, rate: 4.5406, change: 0.02, auctionDate: '2026-11-30' },
      { tenor: 182, rate: 6.1065, change: -0.01, auctionDate: '2026-11-30' },
      { tenor: 364, rate: 9.3994, change: null, auctionDate: '2026-11-30' },
    ]);
  });

  test('a tenor with no auctions is left out', () => {
    assert.deepEqual(toMarketsDisplay({ ...section, tbills: [bill(91, '2026-11-30', 4.5)] }).tbills.map((t) => t.tenor), [91]);
  });

  test('a cache saved by an older version shows what it has', () => {
    const old = { stocks: section.stocks } as MarketsSection;
    assert.deepEqual(toMarketsDisplay(old), { date: '2026-12-10', gseCI: null, gseFSI: null, watchlist: [], tbills: [] });
  });
});
