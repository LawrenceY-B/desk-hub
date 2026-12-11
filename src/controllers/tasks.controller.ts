import type { RequestHandler } from 'express';
import { z } from 'zod';
import { createTask, deleteTask, getTask, listTasks, setTaskDone, updateTask } from '@/services/task.service.js';
import { TASK_PRIORITIES, type Task, type TaskResult, type TasksDeps } from '@/types/task.js';
import { ApiError } from '@/utils/errors.js';
import { sendSuccess } from '@/utils/response.js';

const emptyToNull = (value: string | null | undefined) => (value === '' ? null : value);

const title = z.string().trim().min(1).max(200);
const project = z.string().trim().max(60).nullable().transform(emptyToNull);
const notes = z.string().max(5000).nullable().transform(emptyToNull);
const priority = z.enum(TASK_PRIORITIES);
const dueDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((date) => {
    const time = Date.parse(`${date}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date);
  }, 'Not a real date')
  .nullable();

export const NewTaskBody = z
  .object({
    title,
    project: project.optional(),
    dueDate: dueDate.optional(),
    priority: priority.optional(),
    notes: notes.optional(),
  })
  .strict();

export const TaskPatchBody = z
  .object({
    title: title.optional(),
    project: project.optional(),
    dueDate: dueDate.optional(),
    priority: priority.optional(),
    notes: notes.optional(),
    done: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Send at least one field to change');

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError(400, 'VALIDATION', 'Invalid request body', result.error.issues);
  return result.data;
}

function found(result: TaskResult): Task {
  if (!result.ok) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');
  return result.task;
}

function taskId(params: Record<string, string | string[] | undefined>): string {
  return typeof params.id === 'string' ? params.id : '';
}

export const listTasksController: RequestHandler = async (_req, res) => {
  sendSuccess(res, await listTasks());
};

export const getTaskController: RequestHandler = async (req, res) => {
  const task = await getTask(taskId(req.params));
  if (!task) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');
  sendSuccess(res, task);
};

export function createCreateTaskController(deps: TasksDeps): RequestHandler {
  return async (req, res) => {
    const body = parse(NewTaskBody, req.body);
    const task = await createTask({ ...body, source: 'web' }, deps.now());
    deps.onTasksChanged();
    sendSuccess(res, task, { status: 201 });
  };
}

export function createUpdateTaskController(deps: TasksDeps): RequestHandler {
  return async (req, res) => {
    const id = taskId(req.params);
    const { done, ...changes } = parse(TaskPatchBody, req.body);

    let task = Object.keys(changes).length > 0 ? found(await updateTask(id, changes)) : null;
    if (done !== undefined) task = found(await setTaskDone(id, done, deps.now()));

    deps.onTasksChanged();
    sendSuccess(res, task);
  };
}

export function createDeleteTaskController(deps: TasksDeps): RequestHandler {
  return async (req, res) => {
    if (!(await deleteTask(taskId(req.params)))) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');
    deps.onTasksChanged();
    sendSuccess(res, { deleted: true });
  };
}
