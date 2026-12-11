import type { AppDeps } from '@/types/api.js';
import type { CacheEntry } from '@/types/section.js';

export function fakeAppDeps(entries: CacheEntry<unknown>[] = [], now = new Date('2026-12-11T12:00:00.000Z')): AppDeps {
  return { aggregator: { getAll: () => entries }, now: () => now };
}
