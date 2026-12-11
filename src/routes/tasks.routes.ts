import { Router } from 'express';
import {
  createCreateTaskController,
  createDeleteTaskController,
  createUpdateTaskController,
  getTaskController,
  listTasksController,
} from '@/controllers/tasks.controller.js';
import { requireAuth } from '@/middleware/auth.js';
import type { TasksDeps } from '@/types/task.js';

export function createTasksRouter(deps: TasksDeps): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', listTasksController);
  router.post('/', createCreateTaskController(deps));
  router.get('/:id', getTaskController);
  router.patch('/:id', createUpdateTaskController(deps));
  router.delete('/:id', createDeleteTaskController(deps));

  return router;
}
