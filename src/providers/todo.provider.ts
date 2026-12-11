import { getTodoSection } from '@/services/task.service.js';
import type { SectionProvider } from '@/types/section.js';
import type { TodoProviderDeps, TodoSection } from '@/types/task.js';

const defaultDeps: TodoProviderDeps = { getTodoSection, now: () => new Date() };

export function createTodoProvider(deps: TodoProviderDeps = defaultDeps): SectionProvider<TodoSection> {
  return {
    key: 'todo',

    async fetch() {
      return { data: await deps.getTodoSection(deps.now()), asOf: null };
    },

    // Changes arrive through refresh('todo'); the only scheduled run drops yesterday's done tasks at midnight UTC.
    nextRunAt(_entry, now) {
      return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    },
  };
}
