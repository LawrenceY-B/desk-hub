import type { DeviceConfig, SectionPayload, SectionsPayload, SnapshotMessage } from '@/types/device.js';
import type { DisplayConfig } from '@/types/display.js';
import type { CacheEntry } from '@/types/section.js';
import { hashData } from '@/utils/hash.js';
import { toDisplayData } from './display/index.js';

export const PAYLOAD_VERSION = 3;

export function toSectionPayload(entry: CacheEntry<unknown>): SectionPayload {
  const data = toDisplayData(entry.key, entry.data);
  return {
    data,
    hash: data === null ? null : hashData(data),
    asOf: entry.asOf,
    fetchedAt: entry.fetchedAt,
    stale: entry.stale,
  };
}

export function toDeviceConfig(config: DisplayConfig): DeviceConfig {
  return { sections: config.sections.filter((section) => section.enabled).map((section) => section.key) };
}

export function buildSnapshot(
  entries: CacheEntry<unknown>[],
  config: DeviceConfig,
  epoch: string,
  seq: number,
  now: Date,
): SnapshotMessage {
  const sections: SectionsPayload = {};
  for (const entry of entries) sections[entry.key] = toSectionPayload(entry);

  return { type: 'snapshot', v: PAYLOAD_VERSION, epoch, seq, generatedAt: now.toISOString(), config, sections };
}
