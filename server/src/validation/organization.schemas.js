import { z } from 'zod';
import { USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  ORGANIZATION_STATUSES,
} from '../constants/organization.constants.js';
import { strongPassword } from './auth.schemas.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const optionalObjectId = z
  .union([objectId, z.literal('')])
  .optional()
  .transform((value) => value || undefined);
const optionalText = (maximum) =>
  z
    .union([z.string().trim().max(maximum), z.literal('')])
    .optional()
    .transform((value) => value || undefined);
const phone = optionalText(32);
const personName = z.string().trim().min(1).max(80);
const code = z
  .string()
  .trim()
  .min(2)
  .max(30)
  .regex(/^[A-Za-z0-9_-]+$/);

const address = z
  .object({
    line1: optionalText(160),
    line2: optionalText(160),
    city: optionalText(80),
    state: optionalText(80),
    postalCode: optionalText(24),
    country: optionalText(80),
  })
  .optional();

const emergencyContact = z
  .object({
    name: optionalText(120),
    relationship: optionalText(80),
    phone,
  })
  .optional();

const employeeFields = {
  firstName: personName,
  lastName: personName,
  email: z.email().max(254),
  role: z.enum([USER_ROLES.SUPERVISOR, USER_ROLES.EMPLOYEE]).default(USER_ROLES.EMPLOYEE),
  department: optionalObjectId,
  designation: optionalObjectId,
  manager: optionalObjectId,
  primaryTeam: optionalObjectId,
  teams: z.array(objectId).max(30).default([]),
  authorizedDepartments: z.array(objectId).max(100).default([]),
  jobTitle: optionalText(120),
  phone,
  personalEmail: z
    .union([z.email().max(254), z.literal('')])
    .optional()
    .transform((value) => value || undefined),
  joiningDate: z.coerce.date().optional(),
  employmentStatus: z.enum(Object.values(EMPLOYMENT_STATUSES)).default(EMPLOYMENT_STATUSES.ACTIVE),
  employmentType: z.enum(Object.values(EMPLOYMENT_TYPES)).default(EMPLOYMENT_TYPES.FULL_TIME),
  workLocation: optionalText(120),
  skills: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  address,
  emergencyContact,
};

export const createEmployeeSchema = z.object({
  body: z.object({
    ...employeeFields,
    employeeId: optionalText(40),
    temporaryPassword: strongPassword,
  }),
});

const updateEmployeeFields = Object.fromEntries(
  Object.entries(employeeFields).map(([key, value]) => [key, value.optional()]),
);

export const updateEmployeeSchema = z.object({
  params: z.object({ employeeId: objectId }),
  body: z
    .object({
      ...updateEmployeeFields,
      employeeId: optionalText(40),
      status: z.enum(Object.values(USER_STATUSES)).optional(),
    })
    .refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});

export const employeeIdSchema = z.object({ params: z.object({ employeeId: objectId }) });

export const employeeListSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: optionalText(100),
    department: optionalObjectId,
    team: optionalObjectId,
    role: z.enum(Object.values(USER_ROLES)).optional(),
    employmentStatus: z.enum(Object.values(EMPLOYMENT_STATUSES)).optional(),
  }),
});

export const departmentListSchema = z.object({
  query: z.object({
    search: optionalText(100),
    status: z.enum(Object.values(ORGANIZATION_STATUSES)).optional(),
  }),
});

export const createDepartmentSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code: code.max(20),
    description: optionalText(1000),
    manager: optionalObjectId,
    status: z.enum(Object.values(ORGANIZATION_STATUSES)).default(ORGANIZATION_STATUSES.ACTIVE),
  }),
});

export const updateDepartmentSchema = z.object({
  params: z.object({ departmentId: objectId }),
  body: createDepartmentSchema.shape.body
    .partial()
    .refine((value) => Object.keys(value).length > 0),
});

export const departmentIdSchema = z.object({ params: z.object({ departmentId: objectId }) });

export const createDesignationSchema = z.object({
  params: z.object({ departmentId: objectId }),
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code,
    level: z.coerce.number().int().min(1).max(100).default(1),
    status: z.enum(Object.values(ORGANIZATION_STATUSES)).default(ORGANIZATION_STATUSES.ACTIVE),
  }),
});

export const updateDesignationSchema = z.object({
  params: z.object({ designationId: objectId }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      code: code.optional(),
      level: z.coerce.number().int().min(1).max(100).optional(),
      status: z.enum(Object.values(ORGANIZATION_STATUSES)).optional(),
    })
    .refine((value) => Object.keys(value).length > 0),
});

export const teamListSchema = z.object({
  query: z.object({
    search: optionalText(100),
    department: optionalObjectId,
    status: z.enum(Object.values(ORGANIZATION_STATUSES)).optional(),
  }),
});

export const createTeamSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code,
    description: optionalText(1000),
    department: objectId,
    supervisor: optionalObjectId,
    status: z.enum(Object.values(ORGANIZATION_STATUSES)).default(ORGANIZATION_STATUSES.ACTIVE),
  }),
});

export const updateTeamSchema = z.object({
  params: z.object({ teamId: objectId }),
  body: createTeamSchema.shape.body.partial().refine((value) => Object.keys(value).length > 0),
});

export const teamIdSchema = z.object({ params: z.object({ teamId: objectId }) });

export const manageTeamMembersSchema = z.object({
  params: z.object({ teamId: objectId }),
  body: z.object({
    employeeIds: z.array(objectId).min(1).max(100),
    setPrimary: z.boolean().default(false),
  }),
});

export const removeTeamMemberSchema = z.object({
  params: z.object({ teamId: objectId, employeeId: objectId }),
});
