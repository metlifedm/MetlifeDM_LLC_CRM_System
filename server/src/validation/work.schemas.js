import { z } from 'zod';
import {
  CLIENT_STATUSES,
  CONTRIBUTION_CATEGORIES,
  LEAD_SOURCES,
  LEAD_STAGES,
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/work.constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const optionalId = z
  .union([objectId, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? undefined : v));
const optionalDate = z.union([z.null(), z.coerce.date()]).optional();
const optionalText = (max) => z.string().trim().max(max).optional();
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Use a valid calendar date');
const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  search: optionalText(100),
};

const contact = z.object({
  name: z.string().trim().min(1).max(120),
  email: z
    .union([z.email().max(254), z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  phone: optionalText(32),
});

export const leadListSchema = z.object({
  query: z.object({
    ...pageQuery,
    stage: z.enum(LEAD_STAGES).optional(),
    assignedTo: optionalId,
    department: optionalId,
  }),
});
export const createLeadSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(160),
    companyName: optionalText(160),
    contact,
    source: z.enum(LEAD_SOURCES).default('other'),
    serviceRequirements: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
    estimatedValue: z.coerce.number().min(0).default(0),
    currency: z.string().trim().length(3).default('USD'),
    stage: z.enum(LEAD_STAGES).default('new'),
    assignedTo: optionalId,
    department: optionalId,
    nextFollowUpAt: optionalDate,
    proposal: z
      .object({
        status: z
          .enum(['not_started', 'draft', 'sent', 'accepted', 'rejected'])
          .default('not_started'),
        amount: z.coerce.number().min(0).optional(),
        sentAt: optionalDate,
      })
      .optional(),
  }),
});
export const updateLeadSchema = z.object({
  params: z.object({ leadId: objectId }),
  body: createLeadSchema.shape.body.partial().refine((v) => Object.keys(v).length > 0),
});
export const leadIdSchema = z.object({ params: z.object({ leadId: objectId }) });
export const leadNoteSchema = z.object({
  params: z.object({ leadId: objectId }),
  body: z.object({ content: z.string().trim().min(1).max(4000) }),
});
export const convertLeadSchema = z.object({
  params: z.object({ leadId: objectId }),
  body: z.object({
    type: z.enum(['individual', 'company']).default('company'),
    name: z.string().trim().min(1).max(160),
    country: optionalText(80),
    timezone: optionalText(80),
    accountManager: optionalId,
    department: optionalId,
  }),
});

const clientBody = z.object({
  type: z.enum(['individual', 'company']).default('company'),
  name: z.string().trim().min(1).max(160),
  companyName: optionalText(160),
  primaryContact: contact.partial().optional(),
  address: optionalText(500),
  country: optionalText(80),
  timezone: optionalText(80),
  services: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  accountManager: optionalId,
  department: optionalId,
  status: z.enum(CLIENT_STATUSES).default('active'),
  notes: optionalText(5000),
  contract: z
    .object({
      startDate: optionalDate,
      endDate: optionalDate,
      value: z.coerce.number().min(0).optional(),
      status: z.enum(['draft', 'active', 'expired', 'terminated']).default('draft'),
    })
    .optional(),
});
export const clientListSchema = z.object({
  query: z.object({
    ...pageQuery,
    status: z.enum(CLIENT_STATUSES).optional(),
    accountManager: optionalId,
    department: optionalId,
  }),
});
export const createClientSchema = z.object({ body: clientBody });
export const updateClientSchema = z.object({
  params: z.object({ clientId: objectId }),
  body: clientBody.partial().refine((v) => Object.keys(v).length > 0),
});
export const clientIdSchema = z.object({ params: z.object({ clientId: objectId }) });

const projectBody = z.object({
  name: z.string().trim().min(2).max(180),
  client: objectId,
  serviceCategory: z.string().trim().min(2).max(120),
  description: optionalText(5000),
  objectives: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
  startDate: optionalDate,
  deadline: optionalDate,
  budget: z.coerce.number().min(0).default(0),
  currency: z.string().trim().length(3).default('USD'),
  manager: objectId,
  department: optionalId,
  team: optionalId,
  members: z.array(objectId).max(100).default([]),
  progress: z.coerce.number().min(0).max(100).default(0),
  status: z.enum(PROJECT_STATUSES).default('planning'),
});
export const projectListSchema = z.object({
  query: z.object({
    ...pageQuery,
    status: z.enum(PROJECT_STATUSES).optional(),
    client: optionalId,
    manager: optionalId,
  }),
});
export const createProjectSchema = z.object({ body: projectBody });
export const updateProjectSchema = z.object({
  params: z.object({ projectId: objectId }),
  body: projectBody.partial().refine((v) => Object.keys(v).length > 0),
});
export const projectIdSchema = z.object({ params: z.object({ projectId: objectId }) });
export const projectContributionListSchema = z.object({
  params: z.object({ projectId: objectId }),
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    category: z.enum(CONTRIBUTION_CATEGORIES).optional(),
  }),
});
export const createProjectContributionSchema = z.object({
  params: z.object({ projectId: objectId }),
  body: z.object({
    workDate: calendarDate,
    minutes: z.coerce.number().int().min(1).max(1440),
    category: z.enum(CONTRIBUTION_CATEGORIES).default('other'),
    summary: z.string().trim().min(2).max(240),
    details: optionalText(4000),
  }),
});
export const addMilestoneSchema = z.object({
  params: z.object({ projectId: objectId }),
  body: z.object({
    title: z.string().trim().min(1).max(180),
    dueDate: optionalDate,
    status: z.enum(['pending', 'in_progress', 'completed']).default('pending'),
  }),
});
export const updateMilestoneSchema = z.object({
  params: z.object({ projectId: objectId, milestoneId: objectId }),
  body: z
    .object({
      title: z.string().trim().min(1).max(180).optional(),
      dueDate: optionalDate,
      status: z.enum(['pending', 'in_progress', 'completed']).optional(),
    })
    .refine((v) => Object.keys(v).length > 0),
});

const taskBody = z.object({
  title: z.string().trim().min(2).max(200),
  project: objectId,
  description: optionalText(8000),
  assignedTo: z.array(objectId).min(1).max(30),
  reviewer: optionalId,
  priority: z.enum(TASK_PRIORITIES).default('medium'),
  startDate: optionalDate,
  deadline: optionalDate,
  status: z.enum(TASK_STATUSES).default('todo'),
  progress: z.coerce.number().min(0).max(100).default(0),
  checklist: z
    .array(
      z.object({ text: z.string().trim().min(1).max(300), completed: z.boolean().default(false) }),
    )
    .max(100)
    .default([]),
});
export const taskListSchema = z.object({
  query: z.object({
    ...pageQuery,
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    project: optionalId,
    assignedTo: optionalId,
  }),
});
export const createTaskSchema = z.object({ body: taskBody });
export const updateTaskSchema = z.object({
  params: z.object({ taskId: objectId }),
  body: taskBody.partial().refine((v) => Object.keys(v).length > 0),
});
export const taskIdSchema = z.object({ params: z.object({ taskId: objectId }) });
export const transitionTaskSchema = z.object({
  params: z.object({ taskId: objectId }),
  body: z.object({ status: z.enum(TASK_STATUSES), note: optionalText(1000) }),
});
export const taskCommentSchema = z.object({
  params: z.object({ taskId: objectId }),
  body: z.object({ content: z.string().trim().min(1).max(4000) }),
});
export const taskTimeSchema = z.object({
  params: z.object({ taskId: objectId }),
  body: z.object({
    minutes: z.coerce.number().int().min(1).max(1440),
    note: optionalText(500),
    date: z.coerce.date().optional(),
  }),
});
