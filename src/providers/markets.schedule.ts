import type { MarketsScheduleInput } from '@/types/markets.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// treasury-bills scrapes the previous day's close Mon–Sat from 09:00 UTC, often hours late.
const SLOT_HOURS = [10, 13, 18];
const BACKOFF_BASE = 5 * MINUTE;
const BACKOFF_MAX = HOUR;

export function nextRunAt({ now, consecutiveFailures, retryAt }: MarketsScheduleInput): Date {
  const normal = nextSlot(now);
  if (retryAt) return later(retryAt, normal);
  if (consecutiveFailures === 0) return normal;

  const retry = after(now, Math.min(BACKOFF_BASE * 2 ** (consecutiveFailures - 1), BACKOFF_MAX));
  return isInWindow(retry) ? retry : normal;
}

function nextSlot(from: Date): Date {
  for (let day = startOfDay(from); ; day = after(day, DAY)) {
    if (!isScrapeDay(day)) continue;
    for (const hour of SLOT_HOURS) {
      const slot = after(day, hour * HOUR);
      if (slot > from) return slot;
    }
  }
}

function isInWindow(date: Date): boolean {
  const hour = date.getUTCHours();
  return isScrapeDay(date) && hour >= SLOT_HOURS[0]! && hour <= SLOT_HOURS[SLOT_HOURS.length - 1]!;
}

function isScrapeDay(date: Date): boolean {
  return date.getUTCDay() !== 0;
}

function startOfDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function after(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}

function later(a: Date, b: Date): Date {
  return a > b ? a : b;
}
