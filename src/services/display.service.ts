import { toSectionPayload } from '@/device/payload.js';
import type { WebSnapshot } from '@/types/display.js';
import type { SectionsPayload } from '@/types/device.js';
import type { CacheEntry } from '@/types/section.js';

export function buildWebSnapshot(entries: CacheEntry<unknown>[], now: Date): WebSnapshot {
  const sections: SectionsPayload = {};
  for (const entry of entries) sections[entry.key] = toSectionPayload(entry);

  return { generatedAt: now.toISOString(), sections };
}
