import { Router } from 'express';
import {
  addMilestoneController,
  archiveProjectController,
  createProjectController,
  getProjectController,
  listProjectsController,
  updateMilestoneController,
  updateProjectController,
} from '../controllers/project-task.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addMilestoneSchema,
  createProjectSchema,
  projectIdSchema,
  projectListSchema,
  updateMilestoneSchema,
  updateProjectSchema,
} from '../validation/work.schemas.js';
export const projectRouter = Router();
projectRouter.use(authenticate, requirePasswordChangeComplete);
projectRouter.get('/', validate(projectListSchema), listProjectsController);
projectRouter.post('/', validate(createProjectSchema), createProjectController);
projectRouter.post('/:projectId/milestones', validate(addMilestoneSchema), addMilestoneController);
projectRouter.patch(
  '/:projectId/milestones/:milestoneId',
  validate(updateMilestoneSchema),
  updateMilestoneController,
);
projectRouter.get('/:projectId', validate(projectIdSchema), getProjectController);
projectRouter.patch('/:projectId', validate(updateProjectSchema), updateProjectController);
projectRouter.delete('/:projectId', validate(projectIdSchema), archiveProjectController);
