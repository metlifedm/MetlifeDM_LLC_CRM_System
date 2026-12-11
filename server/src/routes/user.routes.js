import { Router } from 'express';
import {
  createUserController,
  getUserController,
  updateUserRoleController,
} from '../controllers/user.controller.js';
import { PERMISSIONS } from '../constants/auth.constants.js';
import {
  authenticate,
  authorize,
  requirePasswordChangeComplete,
} from '../middleware/auth.middleware.js';
import { loadReadableUser } from '../middleware/user-access.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createUserSchema,
  updateRoleSchema,
  userIdParamsSchema,
} from '../validation/auth.schemas.js';

export const userRouter = Router();

userRouter.use(authenticate);
userRouter.use(requirePasswordChangeComplete);
userRouter.post(
  '/',
  authorize(PERMISSIONS.USERS_CREATE),
  validate(createUserSchema),
  createUserController,
);
userRouter.get('/:userId', validate(userIdParamsSchema), loadReadableUser, getUserController);
userRouter.patch(
  '/:userId/role',
  authorize(PERMISSIONS.ROLES_MANAGE),
  validate(updateRoleSchema),
  updateUserRoleController,
);
