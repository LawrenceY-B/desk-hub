import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { NewTaskBody, TaskPatchBody } from './tasks.controller.js';

describe('NewTaskBody', () => {
  test('needs only a title, trimmed', () => {
    const result = NewTaskBody.safeParse({ title: '  Write F1 types  ' });
    assert.ok(result.success);
    assert.deepEqual(result.data, { title: 'Write F1 types' });
  });

  test('turns empty project and notes into null', () => {
    const result = NewTaskBody.safeParse({ title: 'x', project: '  ', notes: '' });
    assert.ok(result.success);
    assert.deepEqual(result.data, { title: 'x', project: null, notes: null });
  });

  test('accepts real dates and null, rejects others', () => {
    for (const dueDate of ['2026-12-14', '2028-02-29', null]) {
      assert.equal(NewTaskBody.safeParse({ title: 'x', dueDate }).success, true, String(dueDate));
    }
    for (const dueDate of ['2026-02-30', '2026-13-01', '14 Dec', '2026-12-14T10:00:00Z']) {
      assert.equal(NewTaskBody.safeParse({ title: 'x', dueDate }).success, false, dueDate);
    }
  });

  test('rejects an empty title, an unknown priority and fields the web may not set', () => {
    for (const body of [{ title: '   ' }, { title: 'x', priority: 'urgent' }, { title: 'x', source: 'jarvis' }, { title: 'x', doneAt: 'now' }]) {
      assert.equal(NewTaskBody.safeParse(body).success, false, JSON.stringify(body));
    }
  });
});

describe('TaskPatchBody', () => {
  test('accepts any single field, including done', () => {
    for (const body of [{ title: 'New' }, { dueDate: null }, { priority: 'high' }, { done: true }]) {
      assert.equal(TaskPatchBody.safeParse(body).success, true, JSON.stringify(body));
    }
  });

  test('rejects an empty patch and unknown fields', () => {
    assert.equal(TaskPatchBody.safeParse({}).success, false);
    assert.equal(TaskPatchBody.safeParse({ source: 'web' }).success, false);
  });
});
