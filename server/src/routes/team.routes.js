import { Router } from 'express';
import {
  addTeamMembersController,
  archiveTeamController,
  createTeamController,
  getTeamController,
  listTeamsController,
  removeTeamMemberController,
  updateTeamController,
} from '../controllers/team.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTeamSchema,
  manageTeamMembersSchema,
  removeTeamMemberSchema,
  teamIdSchema,
  teamListSchema,
  updateTeamSchema,
} from '../validation/organization.schemas.js';

export const teamRouter = Router();
teamRouter.use(authenticate, requirePasswordChangeComplete);
teamRouter.get('/', validate(teamListSchema), listTeamsController);
teamRouter.post('/', validate(createTeamSchema), createTeamController);
teamRouter.post('/:teamId/members', validate(manageTeamMembersSchema), addTeamMembersController);
teamRouter.delete(
  '/:teamId/members/:employeeId',
  validate(removeTeamMemberSchema),
  removeTeamMemberController,
);
teamRouter.get('/:teamId', validate(teamIdSchema), getTeamController);
teamRouter.patch('/:teamId', validate(updateTeamSchema), updateTeamController);
teamRouter.delete('/:teamId', validate(teamIdSchema), archiveTeamController);
