import type { Aggregator } from '@/types/aggregator.js';
import type { DisplayConfig } from '@/types/display.js';
import type { SectionKey } from '@/types/section.js';

export interface DeviceIdentity {
  id: string;
  name: string;
}

export interface DeviceRecord {
  name: string;
  keyHash: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
}

export interface DeviceSummary extends DeviceIdentity {
  createdAt: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
}

export interface SectionPayload {
  data: unknown;
  hash: string | null;
  asOf: string | null;
  fetchedAt: string | null;
  stale: boolean;
}

export type SectionsPayload = Partial<Record<SectionKey, SectionPayload>>;

interface ServerMessageBase {
  epoch: string;
  seq: number;
  generatedAt: string;
}

export interface DeviceConfig {
  sections: SectionKey[];
}

export interface SnapshotMessage extends ServerMessageBase {
  type: 'snapshot';
  v: number;
  config: DeviceConfig;
  sections: SectionsPayload;
}

export interface SectionMessage extends ServerMessageBase {
  type: 'section';
  key: SectionKey;
  section: SectionPayload;
}

export interface ResumeMessage extends ServerMessageBase {
  type: 'resume';
}

export interface ConfigChangedMessage extends ServerMessageBase {
  type: 'config.changed';
  config: DeviceConfig;
}

export type TaskDoneResult = { ok: true } | { ok: false; reason: 'not-found' | 'error' };

// A reply to one device: it carries the current seq but never advances it.
export type TaskResultMessage = ServerMessageBase & { type: 'task.result'; taskId: string } & TaskDoneResult;

export type ServerMessage = SnapshotMessage | SectionMessage | ResumeMessage | ConfigChangedMessage | TaskResultMessage;

export interface DeviceHubDeps {
  aggregator: Pick<Aggregator, 'getAll' | 'on' | 'off'>;
  config: DisplayConfig;
  authenticate: (key: string) => Promise<DeviceIdentity | null>;
  onSeen?: (device: DeviceIdentity) => void;
  isActive?: (deviceId: string) => Promise<boolean>;
  onTaskDone?: (taskId: string) => Promise<TaskDoneResult>;
  heartbeatMs: number;
  now: () => Date;
  log: (message: string) => void;
  epoch?: string;
}

export interface DeviceHub {
  close(): Promise<void>;
  connectedDevices(): DeviceIdentity[];
  sendConfig(config: DisplayConfig): void;
}
