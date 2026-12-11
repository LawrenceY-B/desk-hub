import { isValidObjectId, type Types } from 'mongoose';
import { TaskModel } from '@/models/task.model.js';
import type { NewTask, Task, TaskChanges, TaskRecord, TaskResult, TodoSection } from '@/types/task.js';

export const DISPLAY_OPEN_LIMIT = 30;

function toTask({ _id, ...record }: TaskRecord & { _id: Types.ObjectId }): Task {
  return {
    id: _id.toString(),
    title: record.title,
    project: record.project,
    source: record.source,
    dueDate: record.dueDate,
    priority: record.priority,
    notes: record.notes,
    doneAt: record.doneAt,
    createdAt: record.createdAt,
  };
}

function startOfDay(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export async function createTask(input: NewTask, now: Date): Promise<Task> {
  const doc = await TaskModel.create({
    title: input.title,
    source: input.source,
    project: input.project ?? null,
    dueDate: input.dueDate ?? null,
    priority: input.priority ?? 'normal',
    notes: input.notes ?? null,
    doneAt: null,
    createdAt: now.toISOString(),
  });
  return toTask(doc.toObject());
}

export async function listTasks(): Promise<Task[]> {
  const records = await TaskModel.find().sort({ createdAt: -1 }).lean();
  return records.map(toTask);
}

export async function getTask(id: string): Promise<Task | null> {
  if (!isValidObjectId(id)) return null;
  const record = await TaskModel.findById(id).lean();
  return record ? toTask(record) : null;
}

export async function updateTask(id: string, changes: TaskChanges): Promise<TaskResult> {
  if (!isValidObjectId(id)) return { ok: false, reason: 'not-found' };
  const record = await TaskModel.findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after', runValidators: true }).lean();
  return record ? { ok: true, task: toTask(record) } : { ok: false, reason: 'not-found' };
}

// Marking a done task done again keeps its original doneAt, so a repeated tap from the display changes nothing.
export async function setTaskDone(id: string, done: boolean, now: Date): Promise<TaskResult> {
  const task = await getTask(id);
  if (!task) return { ok: false, reason: 'not-found' };
  if (done === (task.doneAt !== null)) return { ok: true, task };

  const doneAt = done ? now.toISOString() : null;
  await TaskModel.updateOne({ _id: id }, { $set: { doneAt } });
  return { ok: true, task: { ...task, doneAt } };
}

export async function deleteTask(id: string): Promise<boolean> {
  if (!isValidObjectId(id)) return false;
  return (await TaskModel.deleteOne({ _id: id })).deletedCount === 1;
}

export function buildTodoSection(tasks: Task[], now: Date): TodoSection {
  const today = startOfDay(now);
  const open = tasks
    .filter((task) => task.doneAt === null)
    .sort(
      (a, b) =>
        (a.dueDate === null ? 1 : 0) - (b.dueDate === null ? 1 : 0) ||
        (a.dueDate ?? '').localeCompare(b.dueDate ?? '') ||
        a.createdAt.localeCompare(b.createdAt),
    );
  const doneToday = tasks
    .filter((task) => task.doneAt !== null && task.doneAt >= today)
    .sort((a, b) => a.doneAt!.localeCompare(b.doneAt!));

  return {
    openCount: open.length,
    tasks: [...open.slice(0, DISPLAY_OPEN_LIMIT), ...doneToday].map((task) => ({
      id: task.id,
      title: task.title,
      project: task.project,
      source: task.source,
      dueDate: task.dueDate,
      done: task.doneAt !== null,
    })),
  };
}

export async function getTodoSection(now: Date): Promise<TodoSection> {
  const records = await TaskModel.find({ $or: [{ doneAt: null }, { doneAt: { $gte: startOfDay(now) } }] }).lean();
  return buildTodoSection(records.map(toTask), now);
}
