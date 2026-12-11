import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { RateLimitError } from '@/utils/errors.js';
import { fetchGseMarket, fetchGseStocks, fetchTBills, TreasuryBillsRateLimitError } from './treasury-bills.js';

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

describe('fetchGseMarket', () => {
  test('calls /api/gse/market and keeps the two indices', async () => {
    const gseCI = { value: 13640.5, change: 107.08, changePercent: 0.79 };
    const gseFSI = { value: 6784.25, change: 32.16, changePercent: 0.48 };
    mockFetch({ success: true, data: { date: '2026-12-10', previousDate: '2026-12-09', gseCI, gseFSI, volume: {} }, meta: {} });

    assert.deepEqual(await fetchGseMarket(), { date: '2026-12-10', gseCI, gseFSI });
    assert.equal(urls[0], 'https://treasury-bills.onrender.com/api/gse/market');
  });
});

describe('fetchTBills', () => {
  function row(securityType: string, days: string, interestRate: string | null, discountRate: string | null = '1.0') {
    return { _id: 'x', securityType, days, interestRate, discountRate, createdAt: '', updatedAt: '' };
  }

  test('parses tenor, auction date and string rates, sorted by date then tenor', async () => {
    mockFetch({
      success: true,
      data: [
        row('364 DAY BILL', '30 Nov 2026', '9.3994', '8.5918'),
        row('91 DAY BILL', '02 Nov 2026', '4.6013', '4.5490'),
        row('91 DAY BILL', '30 Nov 2026', '4.5406', '4.4896'),
      ],
    });

    assert.deepEqual(await fetchTBills(), [
      { tenor: 91, auctionDate: '2026-11-02', interestRate: 4.6013, discountRate: 4.549 },
      { tenor: 91, auctionDate: '2026-11-30', interestRate: 4.5406, discountRate: 4.4896 },
      { tenor: 364, auctionDate: '2026-11-30', interestRate: 9.3994, discountRate: 8.5918 },
    ]);
    assert.equal(urls[0], 'https://treasury-bills.onrender.com/api/get-all-tbill');
  });

  test('a rate that is not a number becomes null', async () => {
    mockFetch({ success: true, data: [row('91 DAY BILL', '30 Nov 2026', 'n/a', '')] });
    assert.deepEqual(await fetchTBills(), [{ tenor: 91, auctionDate: '2026-11-30', interestRate: null, discountRate: null }]);
  });

  test('skips rows with an unknown tenor or an unreadable date', async () => {
    mockFetch({ success: true, data: [row('28 DAY BILL', '30 Nov 2026', '1'), row('91 DAY BILL', 'Nov 30', '1')] });
    assert.deepEqual(await fetchTBills(), []);
  });
});
