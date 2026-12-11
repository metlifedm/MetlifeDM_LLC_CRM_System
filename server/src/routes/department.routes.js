import { Router } from 'express';
import {
  archiveDepartmentController,
  createDepartmentController,
  createDesignationController,
  getDepartmentController,
  listDepartmentsController,
  listDesignationsController,
  updateDepartmentController,
  updateDesignationController,
} from '../controllers/department.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createDepartmentSchema,
  createDesignationSchema,
  departmentIdSchema,
  departmentListSchema,
  updateDepartmentSchema,
  updateDesignationSchema,
} from '../validation/organization.schemas.js';

export const departmentRouter = Router();
departmentRouter.use(authenticate, requirePasswordChangeComplete);
departmentRouter.get('/', validate(departmentListSchema), listDepartmentsController);
departmentRouter.post('/', validate(createDepartmentSchema), createDepartmentController);
departmentRouter.patch(
  '/designations/:designationId',
  validate(updateDesignationSchema),
  updateDesignationController,
);
departmentRouter.get(
  '/:departmentId/designations',
  validate(departmentIdSchema),
  listDesignationsController,
);
departmentRouter.post(
  '/:departmentId/designations',
  validate(createDesignationSchema),
  createDesignationController,
);
departmentRouter.get('/:departmentId', validate(departmentIdSchema), getDepartmentController);
departmentRouter.patch(
  '/:departmentId',
  validate(updateDepartmentSchema),
  updateDepartmentController,
);
departmentRouter.delete(
  '/:departmentId',
  validate(departmentIdSchema),
  archiveDepartmentController,
);
