import { Router } from 'express';
import {
  addMilestoneController,
  archiveProjectController,
  createProjectContributionController,
  createProjectController,
  getProjectController,
  listProjectContributionsController,
  listProjectsController,
  updateMilestoneController,
  updateProjectController,
} from '../controllers/project-task.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addMilestoneSchema,
  createProjectContributionSchema,
  createProjectSchema,
  projectContributionListSchema,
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
projectRouter.get(
  '/:projectId/contributions',
  validate(projectContributionListSchema),
  listProjectContributionsController,
);
projectRouter.post(
  '/:projectId/contributions',
  validate(createProjectContributionSchema),
  createProjectContributionController,
);
projectRouter.get('/:projectId', validate(projectIdSchema), getProjectController);
projectRouter.patch('/:projectId', validate(updateProjectSchema), updateProjectController);
projectRouter.delete('/:projectId', validate(projectIdSchema), archiveProjectController);
