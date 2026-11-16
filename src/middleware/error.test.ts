import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import express from 'express';
import { close, listen } from '@/test/http.js';
import type { ApiFailure } from '@/types/api.js';
import { ApiError } from '@/utils/errors.js';
import { errorHandler } from './error.js';

let server: Server;
let baseUrl: string;

before(async () => {
  const app = express();
  app.get('/api-error', () => {
    throw new ApiError(422, 'INVALID', 'Bad input', [{ path: ['title'], message: 'Required' }]);
  });
  app.get('/crash', () => {
    throw new Error('db password is hunter2');
  });
  app.get('/async-crash', async () => {
    await Promise.resolve();
    throw new Error('async boom');
  });
  app.get('/thrown-string', () => {
    throw 'not an Error';
  });
  app.use(errorHandler);
  ({ server, baseUrl } = await listen(app));
});

after(() => close(server));

beforeEach(() => {
  mock.method(console, 'warn', () => {});
  mock.method(console, 'error', () => {});
});

describe('errorHandler', () => {
  test('uses the status, code, message and details of an ApiError', async () => {
    const res = await fetch(`${baseUrl}/api-error`);

    assert.equal(res.status, 422);
    assert.deepEqual(await res.json(), {
      success: false,
      error: { code: 'INVALID', message: 'Bad input', details: [{ path: ['title'], message: 'Required' }] },
    });
  });

  test('turns an unexpected error into a generic 500 without leaking its message', async () => {
    const res = await fetch(`${baseUrl}/crash`);
    const text = await res.text();

    assert.equal(res.status, 500);
    assert.deepEqual(JSON.parse(text), {
      success: false,
      error: { code: 'INTERNAL', message: 'An unexpected error occurred' },
    });
    assert.doesNotMatch(text, /hunter2/);
  });

  test('catches errors thrown by async handlers', async () => {
    const res = await fetch(`${baseUrl}/async-crash`);

    assert.equal(res.status, 500);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'INTERNAL');
  });

  test('handles thrown values that are not Errors', async () => {
    const res = await fetch(`${baseUrl}/thrown-string`);

    assert.equal(res.status, 500);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'INTERNAL');
  });

  test('does not include the stack outside development', async () => {
    const body = (await (await fetch(`${baseUrl}/crash`)).json()) as ApiFailure;

    assert.equal(body.error.stack, undefined);
  });
});
