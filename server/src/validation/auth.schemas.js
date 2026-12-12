import { z } from 'zod';
import { USER_ROLES } from '../constants/auth.constants.js';

const strongPassword = z
  .string()
  .min(12, 'Password must contain at least 12 characters')
  .max(128, 'Password must contain at most 128 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a special character')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
    message: 'Password must not exceed 72 UTF-8 bytes',
  });

const personName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[\p{L}\p{M}' .-]+$/u, 'Name contains unsupported characters');

export const loginSchema = z.object({
  body: z.object({
    email: z.email().max(254),
    password: z.string().min(1).max(128),
  }),
});

export const bootstrapSchema = z.object({
  body: z.object({
    firstName: personName,
    lastName: personName,
    email: z.email().max(254),
    password: strongPassword,
  }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1).max(128),
      newPassword: strongPassword,
      confirmPassword: z.string(),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      path: ['confirmPassword'],
      message: 'Password confirmation does not match',
    }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email: z.email().max(254) }),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z.string().regex(/^[a-f\d]{64}$/i, 'Password reset token is invalid'),
      newPassword: strongPassword,
      confirmPassword: z.string(),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      path: ['confirmPassword'],
      message: 'Password confirmation does not match',
    }),
});

export const createUserSchema = z.object({
  body: z.object({
    employeeId: z.string().trim().min(1).max(40).optional(),
    firstName: personName,
    lastName: personName,
    email: z.email().max(254),
    temporaryPassword: strongPassword,
    role: z.enum(Object.values(USER_ROLES)).default(USER_ROLES.EMPLOYEE),
    department: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    authorizedDepartments: z
      .array(z.string().regex(/^[a-f\d]{24}$/i))
      .max(100)
      .default([]),
    manager: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
  }),
});

export const userIdParamsSchema = z.object({
  params: z.object({
    userId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid user ID'),
  }),
});

export const updateRoleSchema = z.object({
  params: userIdParamsSchema.shape.params,
  body: z.object({
    role: z.enum(Object.values(USER_ROLES)),
  }),
});

export { strongPassword };
