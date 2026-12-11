import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseRetryAfter } from './retry-after.js';

const now = Date.parse('2026-12-11T12:00:00.000Z');

describe('parseRetryAfter', () => {
  test('reads seconds', () => {
    assert.equal(parseRetryAfter('30', now).toISOString(), '2026-12-11T12:00:30.000Z');
  });

  test('reads an HTTP date', () => {
    assert.equal(parseRetryAfter('Fri, 11 Dec 2026 12:05:00 GMT', now).toISOString(), '2026-12-11T12:05:00.000Z');
  });

  test('falls back to a minute when missing or unreadable', () => {
    assert.equal(parseRetryAfter(null, now).toISOString(), '2026-12-11T12:01:00.000Z');
    assert.equal(parseRetryAfter('soon', now).toISOString(), '2026-12-11T12:01:00.000Z');
  });
});
