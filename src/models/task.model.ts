import { model, Schema } from 'mongoose';
import { TASK_PRIORITIES, TASK_SOURCES, type TaskRecord } from '@/types/task.js';

const taskSchema = new Schema<TaskRecord>({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  project: { type: String, default: null, trim: true, maxlength: 60 },
  source: { type: String, required: true, enum: TASK_SOURCES },
  dueDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  priority: { type: String, required: true, enum: TASK_PRIORITIES, default: 'normal' },
  notes: { type: String, default: null, maxlength: 5000 },
  doneAt: { type: String, default: null },
  createdAt: { type: String, required: true },
});

taskSchema.index({ doneAt: 1, dueDate: 1 });

export const TaskModel = model<TaskRecord>('Task', taskSchema);
