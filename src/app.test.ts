import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { fakeAppDeps } from '@/test/app.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure } from '@/types/api.js';
import { createApp } from './app.js';

let server: Server;
let baseUrl: string;

before(async () => {
  ({ server, baseUrl } = await listen(createApp(fakeAppDeps())));
});

after(() => close(server));

beforeEach(() => {
  mock.method(console, 'warn', () => {});
  mock.method(console, 'error', () => {});
});

describe('createApp', () => {
  test('GET /health returns the success envelope', async () => {
    const res = await fetch(`${baseUrl}/health`);

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
    assert.deepEqual(await res.json(), { success: true, data: { ok: true } });
  });

  test('unknown routes return 404 NOT_FOUND', async () => {
    const res = await fetch(`${baseUrl}/nope`);

    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), {
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  test('malformed JSON returns 400 instead of 500', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad',
    });
    const body = (await res.json()) as ApiFailure;

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'BAD_REQUEST');
  });

  test('a body over the JSON limit returns 413', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ x: 'a'.repeat(200_000) }),
    });

    assert.equal(res.status, 413);
    assert.equal(((await res.json()) as ApiFailure).success, false);
  });
});
