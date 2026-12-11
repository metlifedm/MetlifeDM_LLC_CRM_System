import { Router } from 'express';
import {
  archiveEmployeeController,
  createEmployeeController,
  getEmployeeController,
  getEmployeeHistoryController,
  listEmployeesController,
  updateEmployeeController,
} from '../controllers/employee.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createEmployeeSchema,
  employeeIdSchema,
  employeeListSchema,
  updateEmployeeSchema,
} from '../validation/organization.schemas.js';

export const employeeRouter = Router();
employeeRouter.use(authenticate, requirePasswordChangeComplete);
employeeRouter.get('/', validate(employeeListSchema), listEmployeesController);
employeeRouter.post('/', validate(createEmployeeSchema), createEmployeeController);
employeeRouter.get(
  '/:employeeId/history',
  validate(employeeIdSchema),
  getEmployeeHistoryController,
);
employeeRouter.get('/:employeeId', validate(employeeIdSchema), getEmployeeController);
employeeRouter.patch('/:employeeId', validate(updateEmployeeSchema), updateEmployeeController);
employeeRouter.delete('/:employeeId', validate(employeeIdSchema), archiveEmployeeController);
