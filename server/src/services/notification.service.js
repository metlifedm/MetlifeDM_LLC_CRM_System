import { NOTIFICATION_TYPES } from '../constants/communication.constants.js';
import { logger } from '../config/logger.js';
import { NotificationPreference } from '../models/notification-preference.model.js';
import { Notification } from '../models/notification.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { sendNotificationEmail } from './email.service.js';
import { emitToUser } from './socket.service.js';

const preferenceKeys = {
  [NOTIFICATION_TYPES.MESSAGE]: 'messages',
  [NOTIFICATION_TYPES.ANNOUNCEMENT]: 'announcements',
  [NOTIFICATION_TYPES.TASK]: 'tasks',
  [NOTIFICATION_TYPES.LEAVE]: 'leave',
  [NOTIFICATION_TYPES.PROJECT]: 'projects',
  [NOTIFICATION_TYPES.FINANCE]: 'finance',
  [NOTIFICATION_TYPES.SYSTEM]: 'system',
};

function uniqueIds(values) {
  return [...new Set(values.filter(Boolean).map((value) => value.toString()))];
}

async function persistNotifications({ recipients, type, title, body, link, entityType, entityId }) {
  const recipientIds = uniqueIds(recipients);
  if (!recipientIds.length) return [];
  const preferences = await NotificationPreference.find({ user: { $in: recipientIds } }).lean();
  const preferenceByUser = new Map(preferences.map((item) => [item.user.toString(), item]));
  const key = preferenceKeys[type] ?? 'system';
  const inAppRecipients = recipientIds.filter(
    (id) => preferenceByUser.get(id)?.inApp?.[key] !== false,
  );
  const notifications = inAppRecipients.length
    ? await Notification.insertMany(
        inAppRecipients.map((recipient) => ({
          recipient,
          type,
          title,
          body,
          link,
          entityType,
          entityId,
        })),
      )
    : [];
  notifications.forEach((notification) =>
    emitToUser(notification.recipient.toString(), 'notification:new', notification.toJSON()),
  );

  const emailRecipientIds = recipientIds.filter(
    (id) => preferenceByUser.get(id)?.email?.[key] === true,
  );
  if (emailRecipientIds.length) {
    const users = await User.find({ _id: { $in: emailRecipientIds }, archivedAt: null })
      .select('firstName lastName email')
      .lean();
    void sendNotificationEmail(
      users.map((user) => ({
        email: user.email,
        name: `${user.firstName} ${user.lastName}`.trim(),
      })),
      title,
      body,
    );
  }
  return notifications;
}

export async function createNotifications(input) {
  try {
    return await persistNotifications(input);
  } catch (error) {
    logger.error({ err: error, type: input.type }, 'Failed to create notifications');
    return [];
  }
}

export async function listNotifications(query, user) {
  const filter = { recipient: user._id };
  if (query.unread) filter.readAt = null;
  const [notifications, total, unread] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: user._id, readAt: null }),
  ]);
  return {
    notifications,
    unread,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function markNotificationRead(id, user) {
  const notification = await Notification.findOneAndUpdate(
    { _id: id, recipient: user._id },
    { $set: { readAt: new Date() } },
    { new: true },
  );
  if (!notification)
    throw new AppError('Notification was not found', {
      statusCode: 404,
      code: 'NOTIFICATION_NOT_FOUND',
    });
  return notification;
}

export async function markAllNotificationsRead(user) {
  const result = await Notification.updateMany(
    { recipient: user._id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  return result.modifiedCount;
}

export async function getNotificationPreferences(user) {
  return NotificationPreference.findOneAndUpdate(
    { user: user._id },
    { $setOnInsert: { user: user._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

export async function updateNotificationPreferences(input, user) {
  return NotificationPreference.findOneAndUpdate(
    { user: user._id },
    { $set: input, $setOnInsert: { user: user._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  );
}
