import { z } from 'zod';
import { USER_ROLES } from '../constants/auth.constants.js';
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_PRIORITIES,
  CONVERSATION_TYPES,
  NOTIFICATION_SECTIONS,
} from '../constants/communication.constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const optionalText = (maximum) =>
  z
    .union([z.string().trim().max(maximum), z.literal('')])
    .optional()
    .transform((value) => value || undefined);

export const peopleListSchema = z.object({
  query: z.object({ search: optionalText(100) }),
});

export const createConversationSchema = z.object({
  body: z
    .object({
      type: z.enum(Object.values(CONVERSATION_TYPES)),
      title: optionalText(160),
      participants: z.array(objectId).max(99).default([]),
      project: objectId.optional(),
      team: objectId.optional(),
    })
    .superRefine((value, context) => {
      if (value.type === CONVERSATION_TYPES.DIRECT && value.participants.length !== 1)
        context.addIssue({
          code: 'custom',
          path: ['participants'],
          message: 'Select exactly one person for a direct conversation',
        });
      if (value.type === CONVERSATION_TYPES.GROUP && !value.title)
        context.addIssue({
          code: 'custom',
          path: ['title'],
          message: 'Group conversations require a title',
        });
      if (value.type === CONVERSATION_TYPES.PROJECT && !value.project)
        context.addIssue({ code: 'custom', path: ['project'], message: 'Project is required' });
      if (value.type === CONVERSATION_TYPES.TEAM && !value.team)
        context.addIssue({ code: 'custom', path: ['team'], message: 'Team is required' });
    }),
});

export const conversationIdSchema = z.object({
  params: z.object({ conversationId: objectId }),
});

export const messageListSchema = z.object({
  params: z.object({ conversationId: objectId }),
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
});

export const sendMessageSchema = z.object({
  params: z.object({ conversationId: objectId }),
  body: z.object({
    body: z.string().trim().min(1).max(5000),
    replyTo: objectId.optional(),
  }),
});

export const updateMessageSchema = z.object({
  params: z.object({ messageId: objectId }),
  body: z.object({ body: z.string().trim().min(1).max(5000) }),
});

export const messageIdSchema = z.object({ params: z.object({ messageId: objectId }) });

export const createAnnouncementSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(2).max(180),
      body: z.string().trim().min(2).max(10_000),
      audience: z.enum(Object.values(ANNOUNCEMENT_AUDIENCES)),
      departments: z.array(objectId).max(100).default([]),
      teams: z.array(objectId).max(100).default([]),
      roles: z
        .array(z.enum(Object.values(USER_ROLES)))
        .max(3)
        .default([]),
      priority: z.enum(Object.values(ANNOUNCEMENT_PRIORITIES)).default('normal'),
      pinned: z.boolean().default(false),
      expiresAt: z.coerce.date().optional(),
    })
    .superRefine((value, context) => {
      const targetMap = {
        [ANNOUNCEMENT_AUDIENCES.DEPARTMENTS]: value.departments,
        [ANNOUNCEMENT_AUDIENCES.TEAMS]: value.teams,
        [ANNOUNCEMENT_AUDIENCES.ROLES]: value.roles,
      };
      if (targetMap[value.audience] && !targetMap[value.audience].length)
        context.addIssue({
          code: 'custom',
          path: [value.audience],
          message: `Select at least one ${value.audience.slice(0, -1)}`,
        });
      if (value.expiresAt && value.expiresAt <= new Date())
        context.addIssue({
          code: 'custom',
          path: ['expiresAt'],
          message: 'Expiry must be in the future',
        });
    }),
});

export const announcementIdSchema = z.object({
  params: z.object({ announcementId: objectId }),
});

export const notificationListSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    unread: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => value === 'true'),
  }),
});

export const notificationIdSchema = z.object({
  params: z.object({ notificationId: objectId }),
});

export const notificationSectionSchema = z.object({
  params: z.object({ section: z.enum(Object.values(NOTIFICATION_SECTIONS)) }),
});

const preferenceChannels = z
  .object({
    messages: z.boolean().optional(),
    announcements: z.boolean().optional(),
    tasks: z.boolean().optional(),
    leave: z.boolean().optional(),
    projects: z.boolean().optional(),
    finance: z.boolean().optional(),
    system: z.boolean().optional(),
  })
  .optional();

export const updateNotificationPreferencesSchema = z.object({
  body: z
    .object({ inApp: preferenceChannels, email: preferenceChannels })
    .refine((value) => value.inApp || value.email, 'Provide at least one preference channel'),
});
