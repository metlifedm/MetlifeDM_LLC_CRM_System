import { Router } from 'express';
import {
  archiveAnnouncementController,
  createAnnouncementController,
  createConversationController,
  deleteMessageController,
  editMessageController,
  listAnnouncementsController,
  listConversationsController,
  listMessagesController,
  listPeopleController,
  readAnnouncementController,
  readConversationController,
  sendMessageController,
} from '../controllers/communication.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  announcementIdSchema,
  conversationIdSchema,
  createAnnouncementSchema,
  createConversationSchema,
  messageIdSchema,
  messageListSchema,
  peopleListSchema,
  sendMessageSchema,
  updateMessageSchema,
} from '../validation/communication.schemas.js';

export const communicationRouter = Router();
communicationRouter.use(authenticate, requirePasswordChangeComplete);
communicationRouter.get('/people', validate(peopleListSchema), listPeopleController);
communicationRouter.get('/conversations', listConversationsController);
communicationRouter.post(
  '/conversations',
  validate(createConversationSchema),
  createConversationController,
);
communicationRouter.get(
  '/conversations/:conversationId/messages',
  validate(messageListSchema),
  listMessagesController,
);
communicationRouter.post(
  '/conversations/:conversationId/messages',
  validate(sendMessageSchema),
  sendMessageController,
);
communicationRouter.post(
  '/conversations/:conversationId/read',
  validate(conversationIdSchema),
  readConversationController,
);
communicationRouter.patch(
  '/messages/:messageId',
  validate(updateMessageSchema),
  editMessageController,
);
communicationRouter.delete(
  '/messages/:messageId',
  validate(messageIdSchema),
  deleteMessageController,
);
communicationRouter.get('/announcements', listAnnouncementsController);
communicationRouter.post(
  '/announcements',
  validate(createAnnouncementSchema),
  createAnnouncementController,
);
communicationRouter.post(
  '/announcements/:announcementId/read',
  validate(announcementIdSchema),
  readAnnouncementController,
);
communicationRouter.delete(
  '/announcements/:announcementId',
  validate(announcementIdSchema),
  archiveAnnouncementController,
);
