import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SECTION_KEYS } from '@/types/section.js';
import { DisplayConfigBody } from './display.controller.js';

function allSections(enabled = true): { key: string; enabled: boolean }[] {
  return SECTION_KEYS.map((key) => ({ key, enabled }));
}

function messages(body: unknown): string[] {
  const result = DisplayConfigBody.safeParse(body);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('DisplayConfigBody', () => {
  test('accepts every section once, in any order', () => {
    const sections = allSections().reverse();
    const result = DisplayConfigBody.safeParse({ sections });

    assert.ok(result.success);
    assert.deepEqual(result.data.sections, sections);
  });

  test('accepts a config with only one section enabled', () => {
    const sections = allSections(false);
    sections[0] = { key: 'f1', enabled: true };
    sections[SECTION_KEYS.indexOf('f1')] = { key: SECTION_KEYS[0], enabled: false };

    assert.deepEqual(messages({ sections }), []);
  });

  test('rejects a duplicated section and names it', () => {
    const sections = [...allSections(), { key: 'f1', enabled: false }];

    assert.deepEqual(messages({ sections }), ['Duplicate sections: f1']);
  });

  test('rejects missing sections and names them', () => {
    const sections = allSections().filter((s) => s.key !== 'play' && s.key !== 'nba');

    assert.deepEqual(messages({ sections }), ['Missing sections: nba, play']);
  });

  test('a duplicate in place of a missing section reports both', () => {
    const sections = allSections().map((s) => (s.key === 'play' ? { key: 'f1', enabled: true } : s));

    assert.deepEqual(messages({ sections }), ['Duplicate sections: f1', 'Missing sections: play']);
  });

  test('rejects a config with every section off', () => {
    assert.deepEqual(messages({ sections: allSections(false) }), ['At least one section must be enabled']);
  });

  test('rejects unknown keys and wrong types', () => {
    for (const body of [
      {},
      { sections: 'f1' },
      { sections: [...allSections(), { key: 'cricket', enabled: true }] },
      { sections: allSections().map((s) => ({ ...s, enabled: 'yes' })) },
    ]) {
      assert.equal(DisplayConfigBody.safeParse(body).success, false, JSON.stringify(body));
    }
  });
});
