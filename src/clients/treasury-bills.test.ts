import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { RateLimitError } from '@/utils/errors.js';
import { fetchGseStocks, TreasuryBillsRateLimitError } from './treasury-bills.js';

const realFetch = globalThis.fetch;
let urls: string[] = [];

function mockFetch(body: unknown, init: ResponseInit = { status: 200 }) {
  urls = [];
  globalThis.fetch = async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify(body), init);
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const mtn = { symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 };
const aads = { symbol: 'AADS', name: null, board: null, price: 0.46, change: 0, changePercent: 0, volume: 0 };

describe('fetchGseStocks', () => {
  test('calls /api/gse/stocks and unwraps the envelope', async () => {
    mockFetch({ success: true, data: [mtn, aads], meta: { date: '2026-12-10', count: 2, currency: 'GHS' } });

    assert.deepEqual(await fetchGseStocks(), { date: '2026-12-10', stocks: [mtn, aads] });
    assert.equal(urls[0], 'https://treasury-bills.onrender.com/api/gse/stocks');
  });

  test('a 429 becomes a RateLimitError with the Retry-After time', async () => {
    mockFetch({ success: false }, { status: 429, headers: { 'retry-after': '120' } });
    const before = Date.now();

    await assert.rejects(fetchGseStocks(), (err: unknown) => {
      assert.ok(err instanceof TreasuryBillsRateLimitError);
      assert.ok(err instanceof RateLimitError);
      assert.ok(err.retryAt.getTime() >= before + 120_000);
      return true;
    });
  });

  test('other HTTP errors throw with the status', async () => {
    mockFetch({ success: false, status: 500, message: 'boom' }, { status: 500 });
    await assert.rejects(fetchGseStocks(), /treasury-bills API 500/);
  });

  test('an unexpected shape throws instead of passing bad data on', async () => {
    mockFetch({ success: true, data: [{ ...mtn, price: '6.51' }], meta: { date: '2026-12-10' } });
    await assert.rejects(fetchGseStocks(), /unexpected shape/);
  });
});
