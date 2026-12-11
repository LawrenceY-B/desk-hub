import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '@/app.js';
import { SessionModel } from '@/models/session.model.js';
import { TaskModel } from '@/models/task.model.js';
import { fakeAppDeps } from '@/test/app.js';
import { useTestDatabase } from '@/test/db.js';
import { close, listen } from '@/test/http.js';
import type { ApiFailure, ApiSuccess } from '@/types/api.js';
import type { Task } from '@/types/task.js';

// Matches ADMIN_PASSWORD_HASH in .env.test.
const TEST_PASSWORD = 'test-password-123';

let server: Server;
let baseUrl: string;
let cookie = '';
let changes = 0;

async function call(method: string, path: string, body?: unknown, withCookie = true): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (withCookie) headers.cookie = cookie;
  return fetch(`${baseUrl}/api/v1/tasks${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function data<T>(res: Response): Promise<T> {
  return ((await res.json()) as ApiSuccess<T>).data;
}

describe('task routes (MongoDB)', () => {
  const { isConnected, requireDb } = useTestDatabase('task-routes');

  before(async () => {
    ({ server, baseUrl } = await listen(createApp(fakeAppDeps([], { onTasksChanged: () => changes++ }))));
  });

  after(() => close(server));

  beforeEach(async () => {
    changes = 0;
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});
    if (!isConnected()) return;
    await SessionModel.deleteMany({});
    await TaskModel.deleteMany({});
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: TEST_PASSWORD }),
    });
    cookie = res.headers.getSetCookie().find((c) => c.startsWith('dh_session='))?.split(';')[0] ?? '';
  });

  test('every task route needs a session', async () => {
    for (const [method, path] of [['GET', ''], ['POST', ''], ['GET', '/x'], ['PATCH', '/x'], ['DELETE', '/x']] as const) {
      assert.equal((await call(method, path, undefined, false)).status, 401, `${method} ${path}`);
    }
  });

  test('POST creates a web task, returns 201 and notifies once', async (t) => {
    if (!requireDb(t)) return;
    const res = await call('POST', '', { title: 'Write F1 types', project: 'Desk Hub', dueDate: '2026-12-11' });
    const task = await data<Task>(res);

    assert.equal(res.status, 201);
    assert.equal(task.source, 'web');
    assert.equal(task.createdAt, '2026-12-11T12:00:00.000Z');
    assert.equal(changes, 1);
    assert.deepEqual(await data<Task[]>(await call('GET', '')), [task]);
    assert.deepEqual(await data<Task>(await call('GET', `/${task.id}`)), task);
  });

  test('POST with an invalid body returns 400 and creates nothing', async (t) => {
    if (!requireDb(t)) return;
    const res = await call('POST', '', { title: '', dueDate: '2026-02-30' });

    assert.equal(res.status, 400);
    assert.equal(((await res.json()) as ApiFailure).error.code, 'VALIDATION');
    assert.equal(await TaskModel.countDocuments(), 0);
    assert.equal(changes, 0);
  });

  test('PATCH edits fields and marks done in one call', async (t) => {
    if (!requireDb(t)) return;
    const { id } = await data<Task>(await call('POST', '', { title: 'Read QuickFIX/J' }));

    const res = await call('PATCH', `/${id}`, { priority: 'high', done: true });
    const task = await data<Task>(res);

    assert.equal(res.status, 200);
    assert.equal(task.priority, 'high');
    assert.equal(task.doneAt, '2026-12-11T12:00:00.000Z');
    assert.equal(changes, 2);
  });

  test('DELETE removes the task; a second DELETE is 404', async (t) => {
    if (!requireDb(t)) return;
    const { id } = await data<Task>(await call('POST', '', { title: 'Gone soon' }));

    assert.equal((await call('DELETE', `/${id}`)).status, 200);
    const again = await call('DELETE', `/${id}`);
    assert.equal(again.status, 404);
    assert.equal(((await again.json()) as ApiFailure).error.code, 'TASK_NOT_FOUND');
    assert.equal(changes, 2);
  });

  test('unknown and malformed ids are 404 and notify nobody', async (t) => {
    if (!requireDb(t)) return;
    for (const id of ['6ad8caca93eaf7329a97b50f', 'not-an-id']) {
      assert.equal((await call('GET', `/${id}`)).status, 404, `GET ${id}`);
      assert.equal((await call('PATCH', `/${id}`, { done: true })).status, 404, `PATCH ${id}`);
      assert.equal((await call('DELETE', `/${id}`)).status, 404, `DELETE ${id}`);
    }
    assert.equal(changes, 0);
  });
});
