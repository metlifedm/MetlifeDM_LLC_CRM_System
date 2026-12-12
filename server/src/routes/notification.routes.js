import { Router } from 'express';
import {
  getNotificationPreferencesController,
  listNotificationsController,
  readAllNotificationsController,
  readNotificationController,
  readNotificationSectionController,
  updateNotificationPreferencesController,
} from '../controllers/communication.controller.js';
import { PERMISSIONS } from '../constants/auth.constants.js';
import {
  authenticate,
  authorize,
  requirePasswordChangeComplete,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  notificationIdSchema,
  notificationListSchema,
  notificationSectionSchema,
  updateNotificationPreferencesSchema,
} from '../validation/communication.schemas.js';

export const notificationRouter = Router();
notificationRouter.use(authenticate, requirePasswordChangeComplete);
notificationRouter.get(
  '/',
  authorize(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  validate(notificationListSchema),
  listNotificationsController,
);
notificationRouter.post(
  '/read-all',
  authorize(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  readAllNotificationsController,
);
notificationRouter.patch(
  '/sections/:section/read',
  authorize(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  validate(notificationSectionSchema),
  readNotificationSectionController,
);
notificationRouter.patch(
  '/:notificationId/read',
  authorize(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  validate(notificationIdSchema),
  readNotificationController,
);
notificationRouter.get(
  '/preferences/me',
  authorize(PERMISSIONS.NOTIFICATIONS_PREFERENCES_SELF),
  getNotificationPreferencesController,
);
notificationRouter.patch(
  '/preferences/me',
  authorize(PERMISSIONS.NOTIFICATIONS_PREFERENCES_SELF),
  validate(updateNotificationPreferencesSchema),
  updateNotificationPreferencesController,
);
