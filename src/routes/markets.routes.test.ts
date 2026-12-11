import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { SessionModel } from '@/models/session.model.js';
import { WatchlistModel } from '@/models/watchlist.model.js';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import { fakeAppDeps } from '@/test/app.js';
import { useTestDatabase } from '@/test/db.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';
import type { MarketsSection, StockList, Watchlist } from '@/types/markets.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

const now = new Date('2026-12-11T10:00:00.000Z');
const stocks = [{ symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 }];
const mktEntry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: { date: '2026-12-10', stocks }, watchlist: [] } };

let withData: { server: Server; baseUrl: string };
let watchlistChanges = 0;
let empty: { server: Server; baseUrl: string };

async function login(baseUrl: string): Promise<string> {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: TEST_PASSWORD }),
  });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('dh_session='));
  assert.ok(cookie);
  return cookie.split(';')[0] ?? '';
}

describe('markets routes (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('markets-routes');

  before(async () => {
    withData = await listen(createApp(fakeAppDeps([mktEntry], { onWatchlistChanged: () => watchlistChanges++ })));
    empty = await listen(createApp(fakeAppDeps([createEmptyEntry('mkt', now)])));
  });

  after(async () => {
    await close(withData.server);
    await close(empty.server);
  });

  beforeEach(async () => {
    watchlistChanges = 0;
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    if (isConnected()) {
      await SessionModel.deleteMany({});
      await WatchlistModel.deleteMany({});
    }
  });

  test('GET /stocks needs a session', async () => {
    assert.equal((await fetch(`${withData.baseUrl}/api/v1/markets/stocks`)).status, 401);
  });

  test('GET /stocks returns the cached list', async (t) => {
    if (!requireDb(t)) return;
    const res = await fetch(`${withData.baseUrl}/api/v1/markets/stocks`, { headers: { cookie: await login(withData.baseUrl) } });
    const body = (await res.json()) as ApiSuccess<StockList>;

    assert.equal(res.status, 200);
    assert.deepEqual(body.data, { date: '2026-12-10', stale: false, stocks });
  });

  test('GET /stocks before the first fetch returns 503', async (t) => {
    if (!requireDb(t)) return;
    const res = await fetch(`${empty.baseUrl}/api/v1/markets/stocks`, { headers: { cookie: await login(empty.baseUrl) } });

    assert.equal(res.status, 503);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'MARKETS_UNAVAILABLE');
  });

  function putWatchlist(baseUrl: string, cookie: string, body: unknown): Promise<Response> {
    return fetch(`${baseUrl}/api/v1/markets/watchlist`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
  }

  test('GET and PUT /watchlist need a session', async () => {
    assert.equal((await fetch(`${withData.baseUrl}/api/v1/markets/watchlist`)).status, 401);
    assert.equal((await fetch(`${withData.baseUrl}/api/v1/markets/watchlist`, { method: 'PUT' })).status, 401);
  });

  test('GET /watchlist is empty before anything is saved', async (t) => {
    if (!requireDb(t)) return;
    const res = await fetch(`${withData.baseUrl}/api/v1/markets/watchlist`, { headers: { cookie: await login(withData.baseUrl) } });
    assert.deepEqual(((await res.json()) as ApiSuccess<Watchlist>).data, { tickers: [], updatedAt: null });
  });

  test('PUT /watchlist saves uppercased tickers', async (t) => {
    if (!requireDb(t)) return;
    const res = await putWatchlist(withData.baseUrl, await login(withData.baseUrl), { tickers: ['mtngh'] });

    assert.equal(res.status, 200);
    assert.deepEqual(((await res.json()) as ApiSuccess<Watchlist>).data, { tickers: ['MTNGH'], updatedAt: '2026-12-11T12:00:00.000Z' });
    assert.equal(watchlistChanges, 1);
  });

  test('PUT /watchlist with a ticker that is not trading returns 400 and names it', async (t) => {
    if (!requireDb(t)) return;
    const res = await putWatchlist(withData.baseUrl, await login(withData.baseUrl), { tickers: ['MTNGH', 'FAKECO'] });
    const body = (await res.json()) as ApiFailure;

    assert.equal(res.status, 400);
    assert.equal(body.error.code, 'VALIDATION');
    assert.match(JSON.stringify(body.error.details), /Not trading on the GSE: FAKECO/);
    assert.equal(await WatchlistModel.countDocuments(), 0);
    assert.equal(watchlistChanges, 0);
  });

  test('PUT /watchlist adding a ticker before the first fetch returns 503', async (t) => {
    if (!requireDb(t)) return;
    const res = await putWatchlist(empty.baseUrl, await login(empty.baseUrl), { tickers: ['MTNGH'] });

    assert.equal(res.status, 503);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'MARKETS_UNAVAILABLE');
  });
});
