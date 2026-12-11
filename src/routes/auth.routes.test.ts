import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, afterEach, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { SessionModel } from '@/models/session.model.js';
import { useTestDatabase } from '@/test/db.js';
import { fakeAppDeps } from '@/test/app.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

let server: Server;
let baseUrl: string;

function post(path: string, body?: unknown, cookie?: string): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  return fetch(`${baseUrl}/api/v1/auth${path}`, {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function sessionCookie(res: Response): string | undefined {
  return res.headers.getSetCookie().find((c) => c.startsWith('dh_session='));
}

describe('auth routes (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('auth-routes');

  before(async () => {
    ({ server, baseUrl } = await listen(createApp(fakeAppDeps())));
  });

  after(() => close(server));

  beforeEach(async () => {
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    if (isConnected()) await SessionModel.deleteMany({});
  });

  describe('POST /login', () => {
    test('the right password sets an httpOnly session cookie and keeps the token out of the body', async (t) => {
      if (!requireDb(t)) return;
      const res = await post('/login', { password: TEST_PASSWORD });
      const text = await res.text();
      const cookie = sessionCookie(res);

      assert.equal(res.status, 200);
      assert.ok(cookie);
      assert.match(cookie, /^dh_session=dhs_[\w-]{43};/);
      assert.match(cookie, /; HttpOnly/);
      assert.match(cookie, /; SameSite=Lax/);
      assert.match(cookie, /; Path=\//);
      assert.match(cookie, /; Expires=/);

      const body = JSON.parse(text) as ApiSuccess<{ expiresAt: string }>;
      assert.equal(body.success, true);
      assert.equal(new Date(body.data.expiresAt).toISOString(), body.data.expiresAt);
      assert.ok(!text.includes('dhs_'));
      assert.equal(await SessionModel.countDocuments(), 1);
    });

    test('a wrong password returns 401 and creates no session', async (t) => {
      if (!requireDb(t)) return;
      const res = await post('/login', { password: 'not-the-password' });

      assert.equal(res.status, 401);
      assert.equal(((await res.json()) as ApiFailure).error.code, 'INVALID_CREDENTIALS');
      assert.equal(sessionCookie(res), undefined);
      assert.equal(await SessionModel.countDocuments(), 0);
    });

    test('an invalid body returns 400 VALIDATION with details', async (t) => {
      if (!requireDb(t)) return;

      for (const body of [undefined, {}, { password: '' }, { password: 123 }, { password: 'x'.repeat(201) }]) {
        const res = await post('/login', body);
        const json = (await res.json()) as ApiFailure;

        assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
        assert.equal(json.error.code, 'VALIDATION');
        assert.ok(Array.isArray(json.error.details));
      }
      assert.equal(await SessionModel.countDocuments(), 0);
    });
  });

  describe('POST /logout', () => {
    test('deletes the session and clears the cookie', async (t) => {
      if (!requireDb(t)) return;
      const login = await post('/login', { password: TEST_PASSWORD });
      const cookie = sessionCookie(login)!.split(';')[0]!;

      const res = await post('/logout', undefined, cookie);

      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { success: true, data: { loggedOut: true } });
      assert.match(sessionCookie(res) ?? '', /^dh_session=;.*Expires=Thu, 01 Jan 1970/);
      assert.equal(await SessionModel.countDocuments(), 0);
    });

    test('only logs out the session in the cookie', async (t) => {
      if (!requireDb(t)) return;
      const first = sessionCookie(await post('/login', { password: TEST_PASSWORD }))!.split(';')[0]!;
      await post('/login', { password: TEST_PASSWORD });

      await post('/logout', undefined, first);

      assert.equal(await SessionModel.countDocuments(), 1);
    });

    test('succeeds without a cookie or with an unknown one', async (t) => {
      if (!requireDb(t)) return;

      for (const cookie of [undefined, 'dh_session=dhs_unknown', 'dh_session=garbage']) {
        const res = await post('/logout', undefined, cookie);
        assert.equal(res.status, 200, `expected 200 for cookie ${cookie}`);
        assert.ok(sessionCookie(res));
      }
    });
  });

  describe('POST /login rate limit', () => {
    let limitedServer: Server;
    let limitedUrl: string;

    // A fresh app per test, so each starts with an empty limiter.
    beforeEach(async () => {
      ({ server: limitedServer, baseUrl: limitedUrl } = await listen(createApp(fakeAppDeps())));
    });

    afterEach(() => close(limitedServer));

    function login(password: unknown): Promise<Response> {
      return fetch(`${limitedUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
    }

    test('blocks login after 5 wrong passwords, even with the right one', async (t) => {
      if (!requireDb(t)) return;

      for (let i = 0; i < 5; i++) assert.equal((await login('wrong-password')).status, 401);
      const blocked = await login(TEST_PASSWORD);

      assert.equal(blocked.status, 429);
      assert.equal(((await blocked.json()) as ApiFailure).error.code, 'RATE_LIMITED');
      assert.ok(blocked.headers.get('retry-after'));
      assert.equal(await SessionModel.countDocuments(), 0);
    });

    test('successful logins and invalid bodies do not count towards the limit', async (t) => {
      if (!requireDb(t)) return;

      for (let i = 0; i < 5; i++) assert.equal((await login(TEST_PASSWORD)).status, 200);
      for (let i = 0; i < 5; i++) assert.equal((await login('')).status, 400);
      for (let i = 0; i < 4; i++) assert.equal((await login('wrong-password')).status, 401);

      assert.equal((await login(TEST_PASSWORD)).status, 200);
    });
  });

  describe('GET /me (requireAuth)', () => {
    function me(cookie?: string): Promise<Response> {
      return fetch(`${baseUrl}/api/v1/auth/me`, { headers: cookie ? { cookie } : {} });
    }

    test('returns 200 with a live session', async (t) => {
      if (!requireDb(t)) return;
      const cookie = sessionCookie(await post('/login', { password: TEST_PASSWORD }))!.split(';')[0]!;

      const res = await me(cookie);

      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { success: true, data: { loggedIn: true } });
    });

    test('returns 401 after logout', async (t) => {
      if (!requireDb(t)) return;
      const cookie = sessionCookie(await post('/login', { password: TEST_PASSWORD }))!.split(';')[0]!;
      await post('/logout', undefined, cookie);

      assert.equal((await me(cookie)).status, 401);
    });

    test('returns 401 UNAUTHENTICATED for missing, unknown and malformed cookies', async (t) => {
      if (!requireDb(t)) return;

      // cookie-parser turns "j:" values into objects, which must not crash the check.
      for (const cookie of [undefined, 'dh_session=dhs_unknown', 'dh_session=', 'dh_session=j:{"a":1}', 'other=1']) {
        const res = await me(cookie);
        assert.equal(res.status, 401, `expected 401 for cookie ${cookie}`);
        assert.equal(((await res.json()) as ApiFailure).error.code, 'UNAUTHENTICATED');
      }
    });
  });
});
