import type { AppDeps } from '@/types/api.js';
import type { CacheEntry } from '@/types/section.js';

export function fakeAppDeps(entries: CacheEntry<unknown>[] = [], overrides: Partial<AppDeps> = {}): AppDeps {
  const now = new Date('2026-12-11T12:00:00.000Z');
  return {
    aggregator: { getAll: () => entries, getEntry: (key) => entries.find((entry) => entry.key === key) },
    now: () => now,
    onConfigChanged: () => {},
    onWatchlistChanged: () => {},
    onTasksChanged: () => {},
    ...overrides,
  };
}
