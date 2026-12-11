import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { SessionModel } from '@/models/session.model.js';
import { fakeAppDeps } from '@/test/app.js';
import { useTestDatabase } from '@/test/db.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';
import type { WebSnapshot } from '@/types/display.js';
import type { CacheEntry } from '@/types/section.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

const entry: CacheEntry<unknown> = {
  key: 'mkt',
  data: { price: 1 },
  hash: null,
  fetchedAt: '2026-12-11T10:00:00.000Z',
  asOf: '2026-12-11T09:55:00.000Z',
  stale: false,
  consecutiveFailures: 0,
  retryAt: null,
  nextRunAt: '2026-12-11T10:15:00.000Z',
  lastAttemptAt: '2026-12-11T10:00:00.000Z',
  lastError: null,
};

let server: Server;
let baseUrl: string;

async function login(): Promise<string> {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: TEST_PASSWORD }),
  });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('dh_session='));
  assert.ok(cookie);
  return cookie.split(';')[0] ?? '';
}

describe('display routes (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('display-routes');

  before(async () => {
    ({ server, baseUrl } = await listen(createApp(fakeAppDeps([entry]))));
  });

  after(() => close(server));

  beforeEach(async () => {
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    if (isConnected()) await SessionModel.deleteMany({});
  });

  test('GET /snapshot without a session returns 401', async () => {
    const res = await fetch(`${baseUrl}/api/v1/display/snapshot`);

    assert.equal(res.status, 401);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'UNAUTHENTICATED');
  });

  test('GET /snapshot returns the cached sections with generatedAt from the clock', async (t) => {
    if (!requireDb(t)) return;
    const res = await fetch(`${baseUrl}/api/v1/display/snapshot`, { headers: { cookie: await login() } });
    const body = (await res.json()) as ApiSuccess<WebSnapshot>;

    assert.equal(res.status, 200);
    assert.equal(body.data.generatedAt, '2026-12-11T12:00:00.000Z');
    assert.deepEqual(Object.keys(body.data.sections), ['mkt']);
    assert.equal(body.data.sections.mkt?.fetchedAt, entry.fetchedAt);
    assert.equal(body.data.sections.mkt?.stale, false);
  });
});
