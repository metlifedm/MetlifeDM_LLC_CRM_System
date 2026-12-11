import { Router } from 'express';
import { PERMISSIONS } from '../constants/auth.constants.js';
import {
  authenticate,
  authorize,
  requirePasswordChangeComplete,
} from '../middleware/auth.middleware.js';
import { getDashboardController } from '../controllers/dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/',
  authenticate,
  requirePasswordChangeComplete,
  authorize(PERMISSIONS.DASHBOARD_VIEW),
  getDashboardController,
);
