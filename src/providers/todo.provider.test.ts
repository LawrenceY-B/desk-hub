import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createEmptyEntry } from '@/services/section-cache.service.js';
import type { TodoSection } from '@/types/task.js';
import { createTodoProvider } from './todo.provider.js';

const now = new Date('2026-12-11T12:00:00.000Z');
const section: TodoSection = {
  openCount: 1,
  tasks: [{ id: 't1', title: 'Write F1 types', project: 'Desk Hub', source: 'web', dueDate: '2026-12-11', done: false }],
};

describe('todo provider', () => {
  test('fetch reads the section for the current time', async () => {
    let askedFor: Date | null = null;
    const provider = createTodoProvider({
      getTodoSection: async (at) => {
        askedFor = at;
        return section;
      },
      now: () => now,
    });

    assert.deepEqual(await provider.fetch(), { data: section, asOf: null });
    assert.equal(askedFor, now);
  });

  test('runs again at the next midnight UTC', () => {
    const provider = createTodoProvider({ getTodoSection: async () => section, now: () => now });
    const entry = createEmptyEntry<TodoSection>('todo', now);

    assert.equal(provider.nextRunAt(entry, now).toISOString(), '2026-12-12T00:00:00.000Z');
    assert.equal(provider.nextRunAt(entry, new Date('2026-12-31T23:59:00.000Z')).toISOString(), '2027-01-01T00:00:00.000Z');
  });
});
