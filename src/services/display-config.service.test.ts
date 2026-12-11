import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { DisplayConfigModel } from '@/models/display-config.model.js';
import { useTestDatabase } from '@/test/db.js';
import { SECTION_KEYS } from '@/types/section.js';
import { defaultSections, getDisplayConfig, normalizeSections, saveDisplayConfig } from './display-config.service.js';

const now = new Date('2026-12-11T12:00:00.000Z');

describe('defaultSections', () => {
  test('lists every section in SECTION_KEYS order, all enabled', () => {
    const sections = defaultSections();
    assert.deepEqual(sections.map((s) => s.key), [...SECTION_KEYS]);
    assert.ok(sections.every((s) => s.enabled));
  });
});

describe('normalizeSections', () => {
  test('leaves a complete config unchanged, keeping its order', () => {
    const saved = defaultSections().reverse().map((s, i) => ({ ...s, enabled: i % 2 === 0 }));
    assert.deepEqual(normalizeSections(saved), saved);
  });

  test('appends keys added since the config was saved, disabled', () => {
    const saved = [{ key: 'f1', enabled: true }, { key: 'mkt', enabled: false }];
    const result = normalizeSections(saved);
    const added = SECTION_KEYS.filter((key) => key !== 'f1' && key !== 'mkt');

    assert.deepEqual(result.slice(0, 2), saved);
    assert.deepEqual(result.slice(2), added.map((key) => ({ key, enabled: false })));
  });

  test('drops keys that no longer exist', () => {
    const saved = [{ key: 'weather', enabled: true }, ...defaultSections()];
    assert.deepEqual(normalizeSections(saved), defaultSections());
  });

  test('keeps only the first copy of a duplicated key', () => {
    const saved = [{ key: 'f1', enabled: true }, { key: 'f1', enabled: false }];
    assert.deepEqual(normalizeSections(saved)[0], { key: 'f1', enabled: true });
    assert.equal(normalizeSections(saved).length, SECTION_KEYS.length);
  });
});

describe('display-config.service (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('display-config');

  beforeEach(async () => {
    if (isConnected()) await DisplayConfigModel.deleteMany({});
  });

  test('with nothing saved, returns the default without writing it', async (t) => {
    if (!requireDb(t)) return;
    assert.deepEqual(await getDisplayConfig(), { sections: defaultSections(), updatedAt: null });
    assert.equal(await DisplayConfigModel.countDocuments(), 0);
  });

  test('saves and loads a config', async (t) => {
    if (!requireDb(t)) return;
    const sections = defaultSections().reverse().map((s) => ({ ...s, enabled: s.key === 'f1' }));

    assert.deepEqual(await saveDisplayConfig(sections, now), { sections, updatedAt: now.toISOString() });
    assert.deepEqual(await getDisplayConfig(), { sections, updatedAt: now.toISOString() });
  });

  test('saving again replaces the one config document', async (t) => {
    if (!requireDb(t)) return;
    await saveDisplayConfig(defaultSections(), now);
    const later = new Date('2026-12-12T08:00:00.000Z');
    const sections = defaultSections().map((s) => ({ ...s, enabled: s.key !== 'nba' }));
    await saveDisplayConfig(sections, later);

    assert.equal(await DisplayConfigModel.countDocuments(), 1);
    assert.deepEqual(await getDisplayConfig(), { sections, updatedAt: later.toISOString() });
  });

  test('normalizes a stored config that predates a section change', async (t) => {
    if (!requireDb(t)) return;
    await DisplayConfigModel.create({
      _id: 'display',
      sections: [{ key: 'gone', enabled: true }, { key: 'f1', enabled: true }],
      updatedAt: now.toISOString(),
    });

    const config = await getDisplayConfig();
    assert.deepEqual(config.sections[0], { key: 'f1', enabled: true });
    assert.equal(config.sections.length, SECTION_KEYS.length);
    assert.ok(config.sections.slice(1).every((s) => !s.enabled));
  });
});
