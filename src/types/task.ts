export const TASK_SOURCES = ['web', 'jarvis'] as const;
export type TaskSource = (typeof TASK_SOURCES)[number];

export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Task {
  id: string;
  title: string;
  project: string | null;
  source: TaskSource;
  dueDate: string | null;
  priority: TaskPriority;
  notes: string | null;
  doneAt: string | null;
  createdAt: string;
}

export type TaskRecord = Omit<Task, 'id'>;

export interface NewTask {
  title: string;
  source: TaskSource;
  project?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority;
  notes?: string | null;
}

export type TaskChanges = Partial<Pick<Task, 'title' | 'project' | 'dueDate' | 'priority' | 'notes'>>;

export type TaskResult = { ok: true; task: Task } | { ok: false; reason: 'not-found' };

export interface DisplayTask {
  id: string;
  title: string;
  project: string | null;
  source: TaskSource;
  dueDate: string | null;
  done: boolean;
}

export interface TodoSection {
  openCount: number;
  tasks: DisplayTask[];
}

export interface TodoProviderDeps {
  getTodoSection: (now: Date) => Promise<TodoSection>;
  now: () => Date;
}

export interface TasksDeps {
  now: () => Date;
  onTasksChanged: () => void;
}
