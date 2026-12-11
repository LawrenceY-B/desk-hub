import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { TaskModel } from '@/models/task.model.js';
import { useTestDatabase } from '@/test/db.js';
import type { Task } from '@/types/task.js';
import {
  buildTodoSection,
  createTask,
  deleteTask,
  DISPLAY_OPEN_LIMIT,
  getTask,
  getTodoSection,
  listTasks,
  setTaskDone,
  updateTask,
} from './task.service.js';

const now = new Date('2026-12-11T12:00:00.000Z');

function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: `Task ${id}`,
    project: null,
    source: 'web',
    dueDate: null,
    priority: 'normal',
    notes: null,
    doneAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('buildTodoSection', () => {
  test('open by due date (overdue first), then no due date, then done today', () => {
    const section = buildTodoSection(
      [
        task('later', { dueDate: '2026-12-16' }),
        task('done', { doneAt: '2026-12-11T09:00:00.000Z' }),
        task('undated'),
        task('overdue', { dueDate: '2026-12-09' }),
        task('today', { dueDate: '2026-12-11' }),
      ],
      now,
    );

    assert.equal(section.openCount, 4);
    assert.deepEqual(section.tasks.map((t) => [t.id, t.done]), [
      ['overdue', false],
      ['today', false],
      ['later', false],
      ['undated', false],
      ['done', true],
    ]);
  });

  test('ties on due date keep creation order', () => {
    const section = buildTodoSection(
      [
        task('second', { dueDate: '2026-12-12', createdAt: '2026-12-02T00:00:00.000Z' }),
        task('first', { dueDate: '2026-12-12', createdAt: '2026-12-01T00:00:00.000Z' }),
      ],
      now,
    );
    assert.deepEqual(section.tasks.map((t) => t.id), ['first', 'second']);
  });

  test('tasks done before today are left out', () => {
    const section = buildTodoSection([task('yesterday', { doneAt: '2026-12-10T23:59:59.000Z' })], now);
    assert.deepEqual(section, { openCount: 0, tasks: [] });
  });

  test('caps open rows but still counts every open task', () => {
    const many = Array.from({ length: DISPLAY_OPEN_LIMIT + 5 }, (_, i) => task(`t${i}`));
    const section = buildTodoSection([...many, task('done', { doneAt: now.toISOString() })], now);

    assert.equal(section.openCount, DISPLAY_OPEN_LIMIT + 5);
    assert.equal(section.tasks.length, DISPLAY_OPEN_LIMIT + 1);
    assert.equal(section.tasks.at(-1)?.id, 'done');
  });

  test('leaves priority and notes out of the display rows', () => {
    const section = buildTodoSection([task('a', { priority: 'high', notes: 'secret' })], now);
    assert.deepEqual(Object.keys(section.tasks[0]!).sort(), ['done', 'dueDate', 'id', 'project', 'source', 'title']);
  });
});

describe('task.service (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('tasks', async () => {
    await TaskModel.syncIndexes();
  });

  beforeEach(async () => {
    if (isConnected()) await TaskModel.deleteMany({});
  });

  test('creates a task with defaults and reads it back', async (t) => {
    if (!requireDb(t)) return;
    const created = await createTask({ title: 'Write F1 types', source: 'web' }, now);

    assert.deepEqual(created, {
      id: created.id,
      title: 'Write F1 types',
      project: null,
      source: 'web',
      dueDate: null,
      priority: 'normal',
      notes: null,
      doneAt: null,
      createdAt: now.toISOString(),
    });
    assert.deepEqual(await getTask(created.id), created);
    assert.deepEqual(await listTasks(), [created]);
  });

  test('updates only the given fields', async (t) => {
    if (!requireDb(t)) return;
    const { id } = await createTask({ title: 'Read QuickFIX/J', source: 'web', project: 'Tranova' }, now);
    const result = await updateTask(id, { dueDate: '2026-12-18', priority: 'high' });

    assert.equal(result.ok, true);
    assert.deepEqual(result.ok && [result.task.title, result.task.project, result.task.dueDate, result.task.priority], [
      'Read QuickFIX/J',
      'Tranova',
      '2026-12-18',
      'high',
    ]);
  });

  test('marks done, keeps the first doneAt on a repeat, and reopens', async (t) => {
    if (!requireDb(t)) return;
    const { id } = await createTask({ title: 'Order ESP32 kit', source: 'jarvis' }, now);

    const first = await setTaskDone(id, true, now);
    const again = await setTaskDone(id, true, new Date('2026-12-11T13:00:00.000Z'));
    assert.equal(first.ok && first.task.doneAt, now.toISOString());
    assert.equal(again.ok && again.task.doneAt, now.toISOString());
    assert.equal((await getTask(id))?.doneAt, now.toISOString());

    const reopened = await setTaskDone(id, false, now);
    assert.equal(reopened.ok && reopened.task.doneAt, null);
  });

  test('unknown, deleted and malformed ids are not found', async (t) => {
    if (!requireDb(t)) return;
    const { id } = await createTask({ title: 'Gone', source: 'web' }, now);
    assert.equal(await deleteTask(id), true);

    for (const missing of [id, 'not-an-id', '']) {
      assert.deepEqual(await setTaskDone(missing, true, now), { ok: false, reason: 'not-found' });
      assert.deepEqual(await updateTask(missing, { title: 'x' }), { ok: false, reason: 'not-found' });
      assert.equal(await getTask(missing), null);
    }
    assert.equal(await deleteTask(id), false);
  });

  test('the model rejects a malformed due date', async (t) => {
    if (!requireDb(t)) return;
    await assert.rejects(createTask({ title: 'Bad', source: 'web', dueDate: '14 Dec' }, now));
  });

  test('getTodoSection reads open tasks and those done today only', async (t) => {
    if (!requireDb(t)) return;
    const open = await createTask({ title: 'Open', source: 'web', dueDate: '2026-12-14' }, now);
    const doneToday = await createTask({ title: 'Done today', source: 'web' }, now);
    const doneEarlier = await createTask({ title: 'Done yesterday', source: 'web' }, now);
    await setTaskDone(doneToday.id, true, now);
    await setTaskDone(doneEarlier.id, true, new Date('2026-12-10T18:00:00.000Z'));

    const section = await getTodoSection(now);
    assert.equal(section.openCount, 1);
    assert.deepEqual(section.tasks.map((t) => [t.id, t.done]), [
      [open.id, false],
      [doneToday.id, true],
    ]);
  });
});
