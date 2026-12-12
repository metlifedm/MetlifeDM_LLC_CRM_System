import { PERMISSIONS, USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import {
  ANNOUNCEMENT_AUDIENCES,
  CONVERSATION_TYPES,
  NOTIFICATION_TYPES,
} from '../constants/communication.constants.js';
import { Announcement } from '../models/announcement.model.js';
import { Conversation } from '../models/conversation.model.js';
import { Department } from '../models/department.model.js';
import { Message } from '../models/message.model.js';
import { Project } from '../models/project.model.js';
import { Team } from '../models/team.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { assignedDepartmentIds, idOf, teamScopeFilter } from './organization-access.service.js';
import { createNotifications } from './notification.service.js';
import { hasPermission } from './permission.service.js';
import { projectScope } from './work-access.service.js';
import { emitToConversation, joinUserToConversation } from './socket.service.js';
import { recordAuditEvent } from './audit.service.js';

const peopleSelect = 'firstName lastName employeeId jobTitle role avatar status department';
const conversationPopulate = [
  { path: 'participants.user', select: peopleSelect },
  { path: 'admins', select: peopleSelect },
  { path: 'project', select: 'projectNumber name status' },
  { path: 'team', select: 'name code' },
];
const messagePopulate = [
  { path: 'sender', select: peopleSelect },
  { path: 'replyTo', select: 'body sender deletedAt' },
  { path: 'readBy.user', select: 'firstName lastName employeeId' },
];
const announcementPopulate = [
  { path: 'author', select: peopleSelect },
  { path: 'departments', select: 'name code' },
  { path: 'teams', select: 'name code' },
];

function uniqueIds(values) {
  return [...new Set(values.filter(Boolean).map((value) => value.toString()))];
}

function directKey(ids) {
  return [...ids].sort().join(':');
}

async function requireConversation(id, user) {
  const conversation = await Conversation.findOne({
    _id: id,
    'participants.user': user._id,
    archivedAt: null,
  });
  if (!conversation)
    throw new AppError('Conversation was not found', {
      statusCode: 404,
      code: 'CONVERSATION_NOT_FOUND',
    });
  return conversation;
}

function publicMessage(message) {
  const value = message.toJSON ? message.toJSON() : message;
  if (value.deletedAt) value.body = '';
  return value;
}

export async function listCommunicationPeople(query, user) {
  if (!hasPermission(user, PERMISSIONS.COMMUNICATION_USE))
    throw new AppError('Communication access is disabled', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const filter = {
    _id: { $ne: user._id },
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
  };
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const search = new RegExp(escaped, 'i');
    filter.$or = [
      { firstName: search },
      { lastName: search },
      { email: search },
      { employeeId: search },
    ];
  }
  return User.find(filter).select(peopleSelect).sort({ firstName: 1, lastName: 1 }).limit(100);
}

export async function listConversations(user) {
  if (!hasPermission(user, PERMISSIONS.COMMUNICATION_USE))
    throw new AppError('Communication access is disabled', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const conversations = await Conversation.find({
    participants: {
      $elemMatch: { user: user._id, archivedAt: null },
    },
    archivedAt: null,
  })
    .sort({ lastMessageAt: -1 })
    .limit(100)
    .populate(conversationPopulate);
  return conversations.map((conversation) => {
    const value = conversation.toJSON();
    value.currentParticipant = value.participants.find((item) => idOf(item.user) === idOf(user));
    return value;
  });
}

async function resolveConversationParticipants(input, user) {
  if (input.type === CONVERSATION_TYPES.PROJECT) {
    const project = await Project.findOne({
      $and: [{ _id: input.project, archivedAt: null }, projectScope(user)],
    });
    if (!project)
      throw new AppError('Project is not available in your scope', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    return uniqueIds([user._id, project.manager, ...project.members]);
  }
  if (input.type === CONVERSATION_TYPES.TEAM) {
    const team = await Team.findOne({
      $and: [{ _id: input.team, archivedAt: null }, teamScopeFilter(user)],
    });
    if (!team)
      throw new AppError('Team is not available in your scope', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    const members = await User.find({ teams: team._id, archivedAt: null }).distinct('_id');
    return uniqueIds([user._id, team.supervisor, ...members]);
  }
  return uniqueIds([user._id, ...input.participants]);
}

export async function createConversation(input, user) {
  if (!hasPermission(user, PERMISSIONS.COMMUNICATION_USE))
    throw new AppError('Communication access is disabled', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const participants = await resolveConversationParticipants(input, user);
  if (input.type === CONVERSATION_TYPES.DIRECT && participants.length !== 2)
    throw new AppError('Direct conversations require exactly two participants', {
      statusCode: 422,
      code: 'INVALID_DIRECT_CONVERSATION',
    });
  if (participants.length < 2 || participants.length > 100)
    throw new AppError('Conversations require between 2 and 100 participants', {
      statusCode: 422,
      code: 'INVALID_PARTICIPANTS',
    });
  const activeCount = await User.countDocuments({
    _id: { $in: participants },
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
  });
  if (activeCount !== participants.length)
    throw new AppError('One or more participants are unavailable', {
      statusCode: 422,
      code: 'INVALID_PARTICIPANTS',
    });
  const key = input.type === CONVERSATION_TYPES.DIRECT ? directKey(participants) : undefined;
  if (key) {
    const existing = await Conversation.findOne({ directKey: key, archivedAt: null }).populate(
      conversationPopulate,
    );
    if (existing) return existing;
  }
  const conversation = await Conversation.create({
    ...input,
    participants: participants.map((participant) => ({
      user: participant,
      lastReadAt: idOf(participant) === idOf(user) ? new Date() : undefined,
    })),
    admins: [user._id],
    directKey: key,
    createdBy: user._id,
  });
  participants.forEach((participant) => joinUserToConversation(participant, conversation._id));
  return conversation.populate(conversationPopulate);
}

export async function listMessages(conversationId, query, user) {
  await requireConversation(conversationId, user);
  const messages = await Message.find({ conversation: conversationId })
    .sort({ createdAt: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .populate(messagePopulate);
  return messages.reverse().map(publicMessage);
}

export async function sendMessage(conversationId, input, user) {
  const conversation = await requireConversation(conversationId, user);
  if (input.replyTo) {
    const reply = await Message.exists({ _id: input.replyTo, conversation: conversationId });
    if (!reply)
      throw new AppError('Reply target was not found in this conversation', {
        statusCode: 422,
        code: 'INVALID_REPLY_TARGET',
      });
  }
  const message = await Message.create({
    conversation: conversation._id,
    sender: user._id,
    body: input.body,
    replyTo: input.replyTo,
    readBy: [{ user: user._id }],
  });
  const preview = input.body.length > 157 ? `${input.body.slice(0, 157)}…` : input.body;
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: { lastMessageAt: message.createdAt, lastMessagePreview: preview },
      $inc: { 'participants.$[participant].unreadCount': 1 },
    },
    {
      arrayFilters: [{ 'participant.user': { $ne: user._id }, 'participant.muted': false }],
    },
  );
  await message.populate(messagePopulate);
  const payload = publicMessage(message);
  emitToConversation(conversation._id, 'message:new', payload);
  const recipients = conversation.participants
    .filter((item) => idOf(item.user) !== idOf(user) && !item.muted)
    .map((item) => item.user);
  await createNotifications({
    recipients,
    type: NOTIFICATION_TYPES.MESSAGE,
    title: `New message from ${user.fullName}`,
    body: preview,
    link: `/messages?conversation=${conversation._id}`,
    entityType: 'Conversation',
    entityId: conversation._id,
  });
  return payload;
}

export async function markConversationRead(conversationId, user) {
  const conversation = await requireConversation(conversationId, user);
  const now = new Date();
  await Promise.all([
    Conversation.updateOne(
      { _id: conversation._id, 'participants.user': user._id },
      {
        $set: {
          'participants.$.lastReadAt': now,
          'participants.$.unreadCount': 0,
        },
      },
    ),
    Message.updateMany(
      {
        conversation: conversation._id,
        sender: { $ne: user._id },
        'readBy.user': { $ne: user._id },
      },
      { $push: { readBy: { user: user._id, readAt: now } } },
    ),
  ]);
  emitToConversation(conversation._id, 'conversation:read', {
    conversationId: conversation._id,
    userId: user._id,
    readAt: now,
  });
  return { readAt: now };
}

export async function editMessage(id, body, user) {
  const message = await Message.findOne({ _id: id, sender: user._id, deletedAt: null });
  if (!message)
    throw new AppError('Message was not found or cannot be edited', {
      statusCode: 404,
      code: 'MESSAGE_NOT_FOUND',
    });
  await requireConversation(message.conversation, user);
  message.body = body;
  message.editedAt = new Date();
  await message.save();
  await message.populate(messagePopulate);
  const payload = publicMessage(message);
  emitToConversation(message.conversation, 'message:updated', payload);
  return payload;
}

export async function deleteMessage(id, user) {
  const message = await Message.findOne({ _id: id, sender: user._id, deletedAt: null });
  if (!message)
    throw new AppError('Message was not found or cannot be deleted', {
      statusCode: 404,
      code: 'MESSAGE_NOT_FOUND',
    });
  await requireConversation(message.conversation, user);
  message.deletedAt = new Date();
  await message.save();
  await message.populate(messagePopulate);
  const payload = publicMessage(message);
  emitToConversation(message.conversation, 'message:updated', payload);
  return payload;
}

function announcementScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  return {
    $or: [
      { audience: ANNOUNCEMENT_AUDIENCES.COMPANY },
      { audience: ANNOUNCEMENT_AUDIENCES.DEPARTMENTS, departments: user.department },
      { audience: ANNOUNCEMENT_AUDIENCES.TEAMS, teams: { $in: user.teams ?? [] } },
      { audience: ANNOUNCEMENT_AUDIENCES.ROLES, roles: user.role },
      { author: user._id },
    ],
  };
}

export async function listAnnouncements(user) {
  if (!hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_READ))
    throw new AppError('You cannot view announcements', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const now = new Date();
  return Announcement.find({
    $and: [
      announcementScope(user),
      { archivedAt: null, publishedAt: { $lte: now } },
      {
        $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
      },
    ],
  })
    .sort({ pinned: -1, publishedAt: -1 })
    .limit(100)
    .populate(announcementPopulate);
}

async function validateAnnouncementAudience(input, user) {
  if (input.audience === ANNOUNCEMENT_AUDIENCES.DEPARTMENTS) {
    const count = await Department.countDocuments({
      _id: { $in: input.departments },
      archivedAt: null,
    });
    if (count !== new Set(input.departments).size)
      throw new AppError('One or more announcement departments were not found', {
        statusCode: 422,
        code: 'INVALID_ANNOUNCEMENT_AUDIENCE',
      });
  }
  if (input.audience === ANNOUNCEMENT_AUDIENCES.TEAMS) {
    const count = await Team.countDocuments({ _id: { $in: input.teams }, archivedAt: null });
    if (count !== new Set(input.teams).size)
      throw new AppError('One or more announcement teams were not found', {
        statusCode: 422,
        code: 'INVALID_ANNOUNCEMENT_AUDIENCE',
      });
  }
  if (input.audience === ANNOUNCEMENT_AUDIENCES.COMPANY) {
    if (!hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_CREATE_COMPANY))
      throw new AppError('Only the CEO can publish company-wide announcements', {
        statusCode: 403,
        code: 'PERMISSION_DENIED',
      });
    return;
  }
  if (
    !hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_CREATE_COMPANY) &&
    !hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_CREATE_DEPARTMENT)
  )
    throw new AppError('You cannot publish announcements', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  if (user.role === USER_ROLES.SUPERVISOR) {
    const allowedDepartments = assignedDepartmentIds(user);
    if (
      input.audience === ANNOUNCEMENT_AUDIENCES.DEPARTMENTS &&
      input.departments.some((department) => !allowedDepartments.includes(department))
    )
      throw new AppError('One or more departments are outside your scope', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    if (input.audience === ANNOUNCEMENT_AUDIENCES.ROLES)
      throw new AppError('Supervisors cannot publish role-wide announcements', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    if (input.audience === ANNOUNCEMENT_AUDIENCES.TEAMS) {
      const count = await Team.countDocuments({
        _id: { $in: input.teams },
        department: { $in: allowedDepartments },
        archivedAt: null,
      });
      if (count !== new Set(input.teams).size)
        throw new AppError('One or more teams are outside your scope', {
          statusCode: 403,
          code: 'RESOURCE_ACCESS_DENIED',
        });
    }
  }
}

async function announcementRecipients(input) {
  const filter = { status: USER_STATUSES.ACTIVE, archivedAt: null };
  if (input.audience === ANNOUNCEMENT_AUDIENCES.DEPARTMENTS)
    filter.department = { $in: input.departments };
  if (input.audience === ANNOUNCEMENT_AUDIENCES.TEAMS) filter.teams = { $in: input.teams };
  if (input.audience === ANNOUNCEMENT_AUDIENCES.ROLES) filter.role = { $in: input.roles };
  return User.find(filter).select('_id').lean();
}

export async function createAnnouncement(input, user, context) {
  await validateAnnouncementAudience(input, user);
  const announcement = await Announcement.create({ ...input, author: user._id });
  const recipients = await announcementRecipients(input);
  await createNotifications({
    recipients: recipients.map((item) => item._id),
    type: NOTIFICATION_TYPES.ANNOUNCEMENT,
    title: announcement.title,
    body: announcement.body.slice(0, 1000),
    link: '/announcements',
    entityType: 'Announcement',
    entityId: announcement._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'announcement.published',
    targetType: 'Announcement',
    targetId: announcement._id,
    metadata: { audience: announcement.audience, recipients: recipients.length },
    ...context,
  });
  return announcement.populate(announcementPopulate);
}

export async function markAnnouncementRead(id, user) {
  if (!hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_READ))
    throw new AppError('You cannot view announcements', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const announcement = await Announcement.findOne({
    $and: [{ _id: id, archivedAt: null }, announcementScope(user)],
  });
  if (!announcement)
    throw new AppError('Announcement was not found', {
      statusCode: 404,
      code: 'ANNOUNCEMENT_NOT_FOUND',
    });
  if (!announcement.readBy.some((item) => idOf(item.user) === idOf(user))) {
    announcement.readBy.push({ user: user._id });
    await announcement.save();
  }
  return announcement;
}

export async function archiveAnnouncement(id, user, context) {
  const announcement = await Announcement.findOne({ _id: id, archivedAt: null });
  if (!announcement)
    throw new AppError('Announcement was not found', {
      statusCode: 404,
      code: 'ANNOUNCEMENT_NOT_FOUND',
    });
  const canArchive =
    user.role === USER_ROLES.CEO ||
    (idOf(announcement.author) === idOf(user) &&
      hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_CREATE_DEPARTMENT));
  if (!canArchive)
    throw new AppError('You cannot archive this announcement', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  announcement.archivedAt = new Date();
  await announcement.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'announcement.archived',
    targetType: 'Announcement',
    targetId: announcement._id,
    ...context,
  });
}
