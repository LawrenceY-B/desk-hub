import { DisplayConfigModel } from '@/models/display-config.model.js';
import type { DisplayConfig, DisplaySectionConfig, StoredSectionConfig } from '@/types/display.js';
import { SECTION_KEYS, type SectionKey } from '@/types/section.js';

const CONFIG_ID = 'display';

function isSectionKey(key: string): key is SectionKey {
  return (SECTION_KEYS as readonly string[]).includes(key);
}

export function defaultSections(): DisplaySectionConfig[] {
  return SECTION_KEYS.map((key) => ({ key, enabled: true }));
}

export function normalizeSections(saved: StoredSectionConfig[]): DisplaySectionConfig[] {
  const sections: DisplaySectionConfig[] = [];
  const seen = new Set<SectionKey>();

  for (const { key, enabled } of saved) {
    if (!isSectionKey(key) || seen.has(key)) continue;
    seen.add(key);
    sections.push({ key, enabled });
  }

  for (const key of SECTION_KEYS) {
    if (!seen.has(key)) sections.push({ key, enabled: false });
  }

  return sections;
}

export async function getDisplayConfig(): Promise<DisplayConfig> {
  const record = await DisplayConfigModel.findById(CONFIG_ID).lean();
  if (!record) return { sections: defaultSections(), updatedAt: null };

  return { sections: normalizeSections(record.sections), updatedAt: record.updatedAt };
}

export async function saveDisplayConfig(sections: DisplaySectionConfig[], now: Date): Promise<DisplayConfig> {
  const config = { sections: sections.map(({ key, enabled }) => ({ key, enabled })), updatedAt: now.toISOString() };
  await DisplayConfigModel.updateOne({ _id: CONFIG_ID }, { $set: config }, { upsert: true, runValidators: true });
  return config;
}
