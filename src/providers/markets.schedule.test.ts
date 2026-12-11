import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { nextRunAt } from './markets.schedule.js';

// 2026-12-11 is a Friday.
function next(now: string, consecutiveFailures = 0, retryAt: string | null = null): string {
  return nextRunAt({ now: new Date(now), consecutiveFailures, retryAt: retryAt ? new Date(retryAt) : null }).toISOString();
}

describe('markets schedule', () => {
  test('runs at 10:00, 13:00 and 18:00 UTC', () => {
    assert.equal(next('2026-12-11T06:00:00.000Z'), '2026-12-11T10:00:00.000Z');
    assert.equal(next('2026-12-11T10:00:00.000Z'), '2026-12-11T13:00:00.000Z');
    assert.equal(next('2026-12-11T13:00:00.000Z'), '2026-12-11T18:00:00.000Z');
  });

  test('after the last slot: 10:00 the next day', () => {
    assert.equal(next('2026-12-11T18:00:00.000Z'), '2026-12-12T10:00:00.000Z');
  });

  test('runs on Saturday and Monday, never on Sunday', () => {
    assert.equal(next('2026-12-12T13:30:00.000Z'), '2026-12-12T18:00:00.000Z');
    assert.equal(next('2026-12-12T18:00:00.000Z'), '2026-12-14T10:00:00.000Z');
  });

  test('failures back off inside the window, up to an hour', () => {
    assert.equal(next('2026-12-11T10:00:00.000Z', 1), '2026-12-11T10:05:00.000Z');
    assert.equal(next('2026-12-11T10:00:00.000Z', 3), '2026-12-11T10:20:00.000Z');
    assert.equal(next('2026-12-11T10:00:00.000Z', 10), '2026-12-11T11:00:00.000Z');
  });

  test('failures in the evening wait for the next slot instead of retrying all night', () => {
    assert.equal(next('2026-12-11T18:30:00.000Z', 6), '2026-12-12T10:00:00.000Z');
  });

  test('a rate limit waits for Retry-After, but not less than the next slot', () => {
    assert.equal(next('2026-12-11T10:00:00.000Z', 1, '2026-12-11T15:00:00.000Z'), '2026-12-11T15:00:00.000Z');
    assert.equal(next('2026-12-11T10:00:00.000Z', 1, '2026-12-11T10:01:00.000Z'), '2026-12-11T13:00:00.000Z');
  });
});
