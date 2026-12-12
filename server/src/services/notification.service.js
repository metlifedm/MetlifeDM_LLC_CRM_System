import { NOTIFICATION_SECTIONS, NOTIFICATION_TYPES } from '../constants/communication.constants.js';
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

const sectionByType = {
  [NOTIFICATION_TYPES.MESSAGE]: NOTIFICATION_SECTIONS.MESSAGES,
  [NOTIFICATION_TYPES.ANNOUNCEMENT]: NOTIFICATION_SECTIONS.ANNOUNCEMENTS,
  [NOTIFICATION_TYPES.TASK]: NOTIFICATION_SECTIONS.TASKS,
  [NOTIFICATION_TYPES.LEAVE]: NOTIFICATION_SECTIONS.LEAVE,
  [NOTIFICATION_TYPES.PROJECT]: NOTIFICATION_SECTIONS.PROJECTS,
  [NOTIFICATION_TYPES.FINANCE]: NOTIFICATION_SECTIONS.FINANCE,
  [NOTIFICATION_TYPES.SYSTEM]: NOTIFICATION_SECTIONS.SYSTEM,
};

const routeBySection = Object.fromEntries(
  Object.values(NOTIFICATION_SECTIONS)
    .filter((section) => section !== NOTIFICATION_SECTIONS.SYSTEM)
    .map((section) => [section, `/${section}`]),
);

function escapeRegularExpression(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function notificationSectionFrom({ section, link, type }) {
  if (Object.values(NOTIFICATION_SECTIONS).includes(section)) return section;
  const pathname = typeof link === 'string' ? link.split(/[?#]/, 1)[0] : '';
  const matched = Object.entries(routeBySection).find(
    ([, route]) => pathname === route || pathname.startsWith(`${route}/`),
  );
  return matched?.[0] ?? sectionByType[type] ?? NOTIFICATION_SECTIONS.SYSTEM;
}

function legacySectionFilter(section) {
  const route = routeBySection[section];
  if (!route) {
    return {
      section: { $exists: false },
      type: NOTIFICATION_TYPES.SYSTEM,
    };
  }
  const matchingTypes = Object.entries(sectionByType)
    .filter(([, destination]) => destination === section)
    .map(([type]) => type);
  return {
    section: { $exists: false },
    $or: [
      { link: { $regex: `^${escapeRegularExpression(route)}(?:[/?#]|$)` } },
      ...(matchingTypes.length ? [{ type: { $in: matchingTypes } }] : []),
    ],
  };
}

function unreadSummaryPipeline(recipient) {
  const legacySection = {
    $switch: {
      branches: Object.entries(routeBySection).map(([section, route]) => ({
        case: {
          $regexMatch: {
            input: { $ifNull: ['$link', ''] },
            regex: `^${escapeRegularExpression(route)}(?:[/?#]|$)`,
          },
        },
        then: section,
      })),
      default: {
        $switch: {
          branches: Object.entries(sectionByType).map(([type, section]) => ({
            case: { $eq: ['$type', type] },
            then: section,
          })),
          default: NOTIFICATION_SECTIONS.SYSTEM,
        },
      },
    },
  };
  return [
    { $match: { recipient, readAt: null } },
    { $project: { section: { $ifNull: ['$section', legacySection] } } },
    { $group: { _id: '$section', count: { $sum: 1 } } },
  ];
}

function uniqueIds(values) {
  return [...new Set(values.filter(Boolean).map((value) => value.toString()))];
}

async function persistNotifications({
  recipients,
  type,
  section,
  title,
  body,
  link,
  entityType,
  entityId,
}) {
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
          section: notificationSectionFrom({ section, link, type }),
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
  const [notifications, total, unreadSummary] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.aggregate(unreadSummaryPipeline(user._id)),
  ]);
  const unreadBySection = unreadSummary.reduce((summary, item) => {
    summary[item._id] = item.count;
    return summary;
  }, {});
  const unread = unreadSummary.reduce((count, item) => count + item.count, 0);
  return {
    notifications: notifications.map((notification) => ({
      ...notification,
      section: notificationSectionFrom(notification),
    })),
    unread,
    unreadBySection,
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
  ).lean();
  if (!notification)
    throw new AppError('Notification was not found', {
      statusCode: 404,
      code: 'NOTIFICATION_NOT_FOUND',
    });
  emitToUser(user._id.toString(), 'notification:read', {
    notificationId: notification._id.toString(),
    section: notificationSectionFrom(notification),
  });
  return notification;
}

export async function markNotificationSectionRead(section, user) {
  const result = await Notification.updateMany(
    {
      recipient: user._id,
      readAt: null,
      $or: [{ section }, legacySectionFilter(section)],
    },
    { $set: { readAt: new Date() } },
  );
  emitToUser(user._id.toString(), 'notification:section-read', { section });
  return result.modifiedCount;
}

export async function markAllNotificationsRead(user) {
  const result = await Notification.updateMany(
    { recipient: user._id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  emitToUser(user._id.toString(), 'notification:all-read');
  return result.modifiedCount;
}

export const notificationInternals = {
  notificationSectionFrom,
  legacySectionFilter,
  unreadSummaryPipeline,
};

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
