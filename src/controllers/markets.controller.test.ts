import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { WatchlistBody } from './markets.controller.js';

function messages(body: unknown): string[] {
  const result = WatchlistBody.safeParse(body);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('WatchlistBody', () => {
  test('trims and uppercases tickers, keeping their order', () => {
    const result = WatchlistBody.safeParse({ tickers: [' mtngh ', 'Gcb'] });
    assert.ok(result.success);
    assert.deepEqual(result.data.tickers, ['MTNGH', 'GCB']);
  });

  test('accepts an empty watchlist and five tickers', () => {
    assert.deepEqual(messages({ tickers: [] }), []);
    assert.deepEqual(messages({ tickers: ['A', 'B', 'C', 'D', 'E'] }), []);
  });

  test('rejects a sixth ticker', () => {
    assert.equal(WatchlistBody.safeParse({ tickers: ['A', 'B', 'C', 'D', 'E', 'F'] }).success, false);
  });

  test('finds duplicates after uppercasing', () => {
    assert.deepEqual(messages({ tickers: ['MTNGH', 'mtngh'] }), ['Duplicate tickers: MTNGH']);
  });

  test('rejects tickers that are not letters or digits', () => {
    for (const ticker of ['', 'MTN GH', 'GCB;', 'A'.repeat(13)]) {
      assert.equal(WatchlistBody.safeParse({ tickers: [ticker] }).success, false, JSON.stringify(ticker));
    }
  });

  test('rejects a missing or wrongly typed list', () => {
    for (const body of [{}, { tickers: 'MTNGH' }, { tickers: [1] }]) {
      assert.equal(WatchlistBody.safeParse(body).success, false, JSON.stringify(body));
    }
  });
});
