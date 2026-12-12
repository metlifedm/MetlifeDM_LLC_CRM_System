import { Router } from 'express';
import {
  adjustLeaveBalanceController,
  cancelLeaveRequestController,
  createLeaveCategoryController,
  createLeaveRequestController,
  listLeaveBalancesController,
  listLeaveCategoriesController,
  listLeaveRequestsController,
  reviewLeaveRequestController,
  updateLeaveCategoryController,
} from '../controllers/hr.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  adjustBalanceSchema,
  balanceListSchema,
  cancelLeaveSchema,
  createLeaveCategorySchema,
  createLeaveRequestSchema,
  leaveListSchema,
  reviewLeaveSchema,
  updateLeaveCategorySchema,
} from '../validation/hr.schemas.js';

export const leaveRouter = Router();
leaveRouter.use(authenticate, requirePasswordChangeComplete);
leaveRouter.get('/', validate(leaveListSchema), listLeaveRequestsController);
leaveRouter.post('/', validate(createLeaveRequestSchema), createLeaveRequestController);
leaveRouter.get('/categories', listLeaveCategoriesController);
leaveRouter.post('/categories', validate(createLeaveCategorySchema), createLeaveCategoryController);
leaveRouter.patch(
  '/categories/:categoryId',
  validate(updateLeaveCategorySchema),
  updateLeaveCategoryController,
);
leaveRouter.get('/balances', validate(balanceListSchema), listLeaveBalancesController);
leaveRouter.patch('/balances', validate(adjustBalanceSchema), adjustLeaveBalanceController);
leaveRouter.post('/:leaveId/review', validate(reviewLeaveSchema), reviewLeaveRequestController);
leaveRouter.post('/:leaveId/cancel', validate(cancelLeaveSchema), cancelLeaveRequestController);
