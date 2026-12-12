import {
  archiveAnnouncement,
  createAnnouncement,
  createConversation,
  deleteMessage,
  editMessage,
  listAnnouncements,
  listCommunicationPeople,
  listConversations,
  listMessages,
  markAnnouncementRead,
  markConversationRead,
  sendMessage,
} from '../services/communication.service.js';
import {
  getNotificationPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationSectionRead,
  updateNotificationPreferences,
} from '../services/notification.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listPeopleController = asyncHandler(async (request, response) => {
  const people = await listCommunicationPeople(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: { people } });
});
export const listConversationsController = asyncHandler(async (request, response) => {
  const conversations = await listConversations(request.user);
  response.status(200).json({ success: true, data: { conversations } });
});
export const createConversationController = asyncHandler(async (request, response) => {
  const conversation = await createConversation(request.body, request.user);
  response.status(201).json({ success: true, data: { conversation } });
});
export const listMessagesController = asyncHandler(async (request, response) => {
  const messages = await listMessages(
    request.params.conversationId,
    request.validatedQuery,
    request.user,
  );
  response.status(200).json({ success: true, data: { messages } });
});
export const sendMessageController = asyncHandler(async (request, response) => {
  const message = await sendMessage(request.params.conversationId, request.body, request.user);
  response.status(201).json({ success: true, data: { message } });
});
export const readConversationController = asyncHandler(async (request, response) => {
  const result = await markConversationRead(request.params.conversationId, request.user);
  response.status(200).json({ success: true, data: result });
});
export const editMessageController = asyncHandler(async (request, response) => {
  const message = await editMessage(request.params.messageId, request.body.body, request.user);
  response.status(200).json({ success: true, data: { message } });
});
export const deleteMessageController = asyncHandler(async (request, response) => {
  const message = await deleteMessage(request.params.messageId, request.user);
  response.status(200).json({ success: true, data: { message } });
});
export const listAnnouncementsController = asyncHandler(async (request, response) => {
  const announcements = await listAnnouncements(request.user);
  response.status(200).json({ success: true, data: { announcements } });
});
export const createAnnouncementController = asyncHandler(async (request, response) => {
  const announcement = await createAnnouncement(
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { announcement } });
});
export const readAnnouncementController = asyncHandler(async (request, response) => {
  const announcement = await markAnnouncementRead(request.params.announcementId, request.user);
  response.status(200).json({ success: true, data: { announcement } });
});
export const archiveAnnouncementController = asyncHandler(async (request, response) => {
  await archiveAnnouncement(
    request.params.announcementId,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { message: 'Announcement archived' } });
});
export const listNotificationsController = asyncHandler(async (request, response) => {
  const result = await listNotifications(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: result });
});
export const readNotificationController = asyncHandler(async (request, response) => {
  const notification = await markNotificationRead(request.params.notificationId, request.user);
  response.status(200).json({ success: true, data: { notification } });
});
export const readAllNotificationsController = asyncHandler(async (request, response) => {
  const updated = await markAllNotificationsRead(request.user);
  response.status(200).json({ success: true, data: { updated } });
});
export const readNotificationSectionController = asyncHandler(async (request, response) => {
  const updated = await markNotificationSectionRead(request.params.section, request.user);
  response.status(200).json({ success: true, data: { updated } });
});
export const getNotificationPreferencesController = asyncHandler(async (request, response) => {
  const preferences = await getNotificationPreferences(request.user);
  response.status(200).json({ success: true, data: { preferences } });
});
export const updateNotificationPreferencesController = asyncHandler(async (request, response) => {
  const preferences = await updateNotificationPreferences(request.body, request.user);
  response.status(200).json({ success: true, data: { preferences } });
});
