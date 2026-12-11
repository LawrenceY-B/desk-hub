import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { DisplayConfigModel } from '@/models/display-config.model.js';
import { SessionModel } from '@/models/session.model.js';
import { fakeAppDeps } from '@/test/app.js';
import { useTestDatabase } from '@/test/db.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';
import type { DisplayConfig, WebSnapshot } from '@/types/display.js';
import { SECTION_KEYS, type CacheEntry } from '@/types/section.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

const entry: CacheEntry<unknown> = {
  key: 'todo',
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
const changed: DisplayConfig[] = [];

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
    ({ server, baseUrl } = await listen(createApp(fakeAppDeps([entry], { onConfigChanged: (config) => changed.push(config) }))));
  });

  after(() => close(server));

  beforeEach(async () => {
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    changed.length = 0;
    if (isConnected()) {
      await SessionModel.deleteMany({});
      await DisplayConfigModel.deleteMany({});
    }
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
    assert.deepEqual(Object.keys(body.data.sections), ['todo']);
    assert.equal(body.data.sections.todo?.fetchedAt, entry.fetchedAt);
    assert.equal(body.data.sections.todo?.stale, false);
  });

  function putConfig(cookie: string, body: unknown): Promise<Response> {
    return fetch(`${baseUrl}/api/v1/display/config`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
  }

  test('GET /config and PUT /config need a session', async () => {
    assert.equal((await fetch(`${baseUrl}/api/v1/display/config`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/v1/display/config`, { method: 'PUT' })).status, 401);
  });

  test('GET /config returns the default before anything is saved', async (t) => {
    if (!requireDb(t)) return;
    const res = await fetch(`${baseUrl}/api/v1/display/config`, { headers: { cookie: await login() } });
    const body = (await res.json()) as ApiSuccess<DisplayConfig>;

    assert.equal(res.status, 200);
    assert.equal(body.data.updatedAt, null);
    assert.deepEqual(body.data.sections.map((s) => s.key), [...SECTION_KEYS]);
  });

  test('PUT /config saves, returns the config and notifies once', async (t) => {
    if (!requireDb(t)) return;
    const cookie = await login();
    const sections = SECTION_KEYS.map((key) => ({ key, enabled: key === 'f1' })).reverse();

    const res = await putConfig(cookie, { sections });
    const body = (await res.json()) as ApiSuccess<DisplayConfig>;
    const expected = { sections, updatedAt: '2026-12-11T12:00:00.000Z' };

    assert.equal(res.status, 200);
    assert.deepEqual(body.data, expected);
    assert.deepEqual(changed, [expected]);

    const saved = (await (await fetch(`${baseUrl}/api/v1/display/config`, { headers: { cookie } })).json()) as ApiSuccess<DisplayConfig>;
    assert.deepEqual(saved.data, expected);
  });

  test('PUT /config with an invalid body returns 400 and notifies nobody', async (t) => {
    if (!requireDb(t)) return;
    const res = await putConfig(await login(), { sections: SECTION_KEYS.map((key) => ({ key, enabled: false })) });
    const body = (await res.json()) as ApiFailure;

    assert.equal(res.status, 400);
    assert.equal(body.error.code, 'VALIDATION');
    assert.deepEqual(changed, []);
    assert.equal(await DisplayConfigModel.countDocuments(), 0);
  });
});
