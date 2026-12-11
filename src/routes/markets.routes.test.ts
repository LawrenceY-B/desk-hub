import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { SessionModel } from '@/models/session.model.js';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import { fakeAppDeps } from '@/test/app.js';
import { useTestDatabase } from '@/test/db.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';
import type { MarketsSection, StockList } from '@/types/markets.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

const now = new Date('2026-12-11T10:00:00.000Z');
const stocks = [{ symbol: 'MTNGH', name: 'MTN Ghana', board: 'Main', price: 6.51, change: 0.06, changePercent: 0.93, volume: 556819 }];
const mktEntry = { ...createEmptyEntry<MarketsSection>('mkt', now), data: { stocks: { date: '2026-12-10', stocks } } };

let withData: { server: Server; baseUrl: string };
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
    withData = await listen(createApp(fakeAppDeps([mktEntry])));
    empty = await listen(createApp(fakeAppDeps([createEmptyEntry('mkt', now)])));
  });

  after(async () => {
    await close(withData.server);
    await close(empty.server);
  });

  beforeEach(async () => {
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    if (isConnected()) await SessionModel.deleteMany({});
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
});
