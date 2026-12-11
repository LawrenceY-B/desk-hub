import type { Aggregator } from '@/types/aggregator.js';
import type { SectionsPayload } from '@/types/device.js';
import type { TBillTenor } from '@/types/markets.js';
import type { SectionKey } from '@/types/section.js';
import type { Point } from '@/types/track.js';

export type SessionKey = 'fp1' | 'fp2' | 'fp3' | 'sprintQualifying' | 'sprint' | 'qualifying' | 'race';

export interface F1DisplaySession {
  key: SessionKey;
  date: string;
  startsAt: string | null;
}

export interface F1DisplayNext {
  round: number;
  name: string;
  circuit: string;
  date: string;
  startsAt: string | null;
  sessions: F1DisplaySession[];
  track: { width: number; height: number; points: Point[] } | null;
}

export interface F1DisplayResultRow {
  pos: number;
  driver: string;
  team: string;
  grid: number | null;
  gap: string;
}

export interface F1DisplayResult {
  round: number;
  name: string;
  date: string;
  rows: F1DisplayResultRow[];
  biggestGain: { driver: string; positions: number; grid: number; finish: number } | null;
}

export interface F1DisplayStandings {
  round: number;
  drivers: { pos: number | null; driver: string; team: string | null; points: number }[];
  constructors: { pos: number | null; team: string; points: number }[];
  leader: { driver: string; margin: number | null } | null;
}

export interface F1Display {
  next: F1DisplayNext | null;
  result: F1DisplayResult | null;
  standings: F1DisplayStandings | null;
}

export interface MarketsDisplayRow {
  symbol: string;
  price: number | null;
  changePercent: number | null;
}

export interface MarketsDisplayIndex {
  value: number | null;
  changePercent: number | null;
}

export interface MarketsDisplayTBill {
  tenor: TBillTenor;
  rate: number | null;
  change: number | null;
  auctionDate: string;
}

export interface MarketsDisplay {
  date: string;
  gseCI: MarketsDisplayIndex | null;
  gseFSI: MarketsDisplayIndex | null;
  watchlist: MarketsDisplayRow[];
  tbills: MarketsDisplayTBill[];
}

export type DisplayMapper = (data: unknown) => unknown;
export type DisplayMappers = Partial<Record<SectionKey, DisplayMapper>>;

export interface WebSnapshot {
  generatedAt: string;
  sections: SectionsPayload;
}

export interface DisplaySectionConfig {
  key: SectionKey;
  enabled: boolean;
}

export interface DisplayConfig {
  sections: DisplaySectionConfig[];
  updatedAt: string | null;
}

export interface StoredSectionConfig {
  key: string;
  enabled: boolean;
}

export interface DisplayConfigRecord {
  _id: string;
  sections: StoredSectionConfig[];
  updatedAt: string;
}

export interface DisplayDeps {
  aggregator: Pick<Aggregator, 'getAll'>;
  now: () => Date;
  onConfigChanged: (config: DisplayConfig) => void;
}
