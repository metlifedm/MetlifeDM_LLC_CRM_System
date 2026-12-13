import { Router } from 'express';
import {
  addTaskCommentController,
  addTaskTimeController,
  archiveTaskController,
  createTaskController,
  getTaskController,
  listTasksController,
  transitionTaskController,
  updateTaskController,
} from '../controllers/project-task.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTaskSchema,
  taskCommentSchema,
  taskIdSchema,
  taskListSchema,
  taskTimeSchema,
  transitionTaskSchema,
  updateTaskSchema,
} from '../validation/work.schemas.js';
export const taskRouter = Router();
taskRouter.use(authenticate, requirePasswordChangeComplete);
taskRouter.get('/', validate(taskListSchema), listTasksController);
taskRouter.post('/', validate(createTaskSchema), createTaskController);
taskRouter.post('/:taskId/transition', validate(transitionTaskSchema), transitionTaskController);
taskRouter.post('/:taskId/comments', validate(taskCommentSchema), addTaskCommentController);
taskRouter.post('/:taskId/time', validate(taskTimeSchema), addTaskTimeController);
taskRouter.get('/:taskId', validate(taskIdSchema), getTaskController);
taskRouter.patch('/:taskId', validate(updateTaskSchema), updateTaskController);
taskRouter.delete('/:taskId', validate(taskIdSchema), archiveTaskController);
