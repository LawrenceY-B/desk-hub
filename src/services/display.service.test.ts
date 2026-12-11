import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildSnapshot } from '@/device/payload.js';
import type { CacheEntry } from '@/types/section.js';
import { buildWebSnapshot } from './display.service.js';

function makeEntry(overrides: Partial<CacheEntry<unknown>> = {}): CacheEntry<unknown> {
  return {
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
    ...overrides,
  };
}

describe('buildWebSnapshot', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');

  test('returns no sections when the cache is empty', () => {
    assert.deepEqual(buildWebSnapshot([], now), { generatedAt: '2026-12-11T12:00:00.000Z', sections: {} });
  });

  test('matches the sections a device snapshot would carry', () => {
    const entries = [makeEntry(), makeEntry({ key: 'todo', data: null, stale: true, fetchedAt: null, asOf: null })];
    const web = buildWebSnapshot(entries, now);

    assert.equal(web.generatedAt, now.toISOString());
    assert.deepEqual(web.sections, buildSnapshot(entries, { sections: [] }, 'e', 0, now).sections);
    assert.equal(web.sections.todo?.data, null);
    assert.equal(web.sections.todo?.hash, null);
    assert.equal(web.sections.todo?.stale, true);
  });

  test('leaves out epoch and seq', () => {
    assert.deepEqual(Object.keys(buildWebSnapshot([makeEntry()], now)).sort(), ['generatedAt', 'sections']);
  });
});
