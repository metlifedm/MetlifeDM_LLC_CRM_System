import { z } from 'zod';
import { ATTENDANCE_STATUSES, LEAVE_STATUSES } from '../constants/hr.constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
const optionalText = (maximum) =>
  z
    .union([z.string().trim().max(maximum), z.literal('')])
    .optional()
    .transform((value) => value || undefined);
const listPage = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(31),
};

export const attendanceListSchema = z.object({
  query: z.object({
    ...listPage,
    employee: objectId.optional(),
    department: objectId.optional(),
    status: z.enum(Object.values(ATTENDANCE_STATUSES)).optional(),
    from: dateKey.optional(),
    to: dateKey.optional(),
  }),
});

export const attendanceSummarySchema = z.object({
  query: z.object({
    employee: objectId.optional(),
    department: objectId.optional(),
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM')
      .optional(),
  }),
});

export const attendanceTodaySchema = z.object({
  query: z.object({ schedule: objectId.optional() }),
});

export const attendanceNoteSchema = z.object({ body: z.object({ note: optionalText(1000) }) });
export const attendanceCheckInSchema = z.object({
  body: z.object({
    schedule: objectId.optional(),
    note: optionalText(1000),
  }),
});

export const attendanceIdSchema = z.object({
  params: z.object({ attendanceId: objectId }),
});

export const adjustAttendanceSchema = z.object({
  params: z.object({ attendanceId: objectId }),
  body: z
    .object({
      checkInAt: z.coerce.date().optional(),
      checkOutAt: z.coerce.date().optional(),
      status: z.enum(Object.values(ATTENDANCE_STATUSES)).optional(),
      note: optionalText(1000),
      adjustmentReason: z.string().trim().min(3).max(1000),
    })
    .refine((value) => Object.keys(value).length > 1, 'Provide a field to adjust'),
});

const scheduleFields = {
  name: z.string().trim().min(2).max(120),
  department: objectId.optional(),
  timezone: z.string().trim().min(3).max(80),
  workingDays: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .refine((days) => new Set(days).size === days.length, 'Working days must be unique'),
  startTime: time,
  endTime: time,
  breakMinutes: z.coerce.number().int().min(0).max(240).default(60),
  graceMinutes: z.coerce.number().int().min(0).max(180).default(15),
  fullDayMinutes: z.coerce.number().int().min(60).max(1440).default(480),
  halfDayMinutes: z.coerce.number().int().min(30).max(720).default(240),
  active: z.boolean().default(true),
};
const scheduleBody = z
  .object(scheduleFields)
  .refine((value) => value.endTime > value.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  })
  .refine((value) => value.halfDayMinutes <= value.fullDayMinutes, {
    message: 'Half-day minutes cannot exceed full-day minutes',
    path: ['halfDayMinutes'],
  });

export const createScheduleSchema = z.object({ body: scheduleBody });
export const updateScheduleSchema = z.object({
  params: z.object({ scheduleId: objectId }),
  body: z
    .object(scheduleFields)
    .partial()
    .refine((value) => Object.keys(value).length > 0),
});

const categoryBody = z.object({
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/),
  description: optionalText(1000),
  annualAllowance: z.coerce.number().min(0).max(366).default(0),
  carryForwardLimit: z.coerce.number().min(0).max(366).default(0),
  minimumNoticeDays: z.coerce.number().int().min(0).max(365).default(0),
  maximumConsecutiveDays: z.coerce.number().min(1).max(366).default(30),
  paid: z.boolean().default(true),
  active: z.boolean().default(true),
});

export const createLeaveCategorySchema = z.object({ body: categoryBody });
export const updateLeaveCategorySchema = z.object({
  params: z.object({ categoryId: objectId }),
  body: categoryBody.partial().refine((value) => Object.keys(value).length > 0),
});

export const leaveListSchema = z.object({
  query: z.object({
    ...listPage,
    employee: objectId.optional(),
    department: objectId.optional(),
    category: objectId.optional(),
    status: z.enum(Object.values(LEAVE_STATUSES)).optional(),
    year: z.coerce.number().int().min(2000).max(2200).optional(),
  }),
});

export const createLeaveRequestSchema = z.object({
  body: z.object({
    category: objectId,
    startDate: dateKey,
    endDate: dateKey,
    reason: z.string().trim().min(3).max(2000),
  }),
});

export const leaveIdSchema = z.object({ params: z.object({ leaveId: objectId }) });

export const reviewLeaveSchema = z.object({
  params: z.object({ leaveId: objectId }),
  body: z.object({
    decision: z.enum([LEAVE_STATUSES.APPROVED, LEAVE_STATUSES.REJECTED]),
    note: optionalText(1000),
  }),
});

export const cancelLeaveSchema = z.object({
  params: z.object({ leaveId: objectId }),
  body: z.object({ reason: optionalText(1000) }),
});

export const balanceListSchema = z.object({
  query: z.object({
    employee: objectId.optional(),
    year: z.coerce
      .number()
      .int()
      .min(2000)
      .max(2200)
      .default(() => new Date().getUTCFullYear()),
  }),
});

export const adjustBalanceSchema = z.object({
  body: z.object({
    employee: objectId,
    category: objectId,
    year: z.coerce.number().int().min(2000).max(2200),
    adjustment: z.coerce.number().min(-366).max(366),
    reason: z.string().trim().min(3).max(500),
  }),
});
