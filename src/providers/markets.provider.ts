import { fetchGseStocks } from '@/clients/treasury-bills.js';
import type { MarketsProviderDeps, MarketsSection } from '@/types/markets.js';
import type { SectionProvider } from '@/types/section.js';
import { nextRunAt as scheduleNextRun } from './markets.schedule.js';

const defaultDeps: MarketsProviderDeps = { fetchGseStocks };

export function createMarketsProvider(deps: MarketsProviderDeps = defaultDeps): SectionProvider<MarketsSection> {
  return {
    key: 'mkt',

    async fetch() {
      const stocks = await deps.fetchGseStocks();
      return { data: { stocks }, asOf: `${stocks.date}T00:00:00.000Z` };
    },

    nextRunAt(entry, now) {
      if (entry.data === null && entry.consecutiveFailures === 0) return now;

      return scheduleNextRun({
        now,
        consecutiveFailures: entry.consecutiveFailures,
        retryAt: entry.retryAt ? new Date(entry.retryAt) : null,
      });
    },
  };
}
