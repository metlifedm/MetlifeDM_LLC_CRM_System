import { z } from 'zod';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_ENTITY_TYPES,
  DOCUMENT_VISIBILITIES,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUSES,
  INVOICE_STATUSES,
  PAYMENT_METHODS,
  PAYROLL_STATUSES,
} from '../constants/finance.constants.js';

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
const currency = z
  .string()
  .trim()
  .length(3)
  .regex(/^[A-Za-z]{3}$/)
  .transform((value) => value.toUpperCase());
const money = z.coerce.number().min(0).max(1_000_000_000);
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
};

const invoiceBody = z
  .object({
    client: objectId,
    project: optionalObjectId,
    issueDate: z.coerce.date(),
    dueDate: z.coerce.date(),
    currency: currency.default('USD'),
    lineItems: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(500),
          quantity: z.coerce.number().min(0.01).max(1_000_000),
          unitPrice: money,
        }),
      )
      .min(1)
      .max(100),
    taxRate: z.coerce.number().min(0).max(100).default(0),
    discountAmount: money.default(0),
    notes: optionalText(5000),
    terms: optionalText(5000),
  })
  .refine((value) => value.dueDate >= value.issueDate, {
    path: ['dueDate'],
    message: 'Due date cannot be before issue date',
  });

export const createInvoiceSchema = z.object({ body: invoiceBody });
export const updateInvoiceSchema = z.object({
  params: z.object({ invoiceId: objectId }),
  body: z
    .object({
      client: objectId.optional(),
      project: optionalObjectId,
      issueDate: z.coerce.date().optional(),
      dueDate: z.coerce.date().optional(),
      currency: currency.optional(),
      lineItems: z
        .array(
          z.object({
            description: z.string().trim().min(1).max(500),
            quantity: z.coerce.number().min(0.01).max(1_000_000),
            unitPrice: money,
          }),
        )
        .min(1)
        .max(100)
        .optional(),
      taxRate: z.coerce.number().min(0).max(100).optional(),
      discountAmount: money.optional(),
      notes: optionalText(5000),
      terms: optionalText(5000),
    })
    .refine((value) => Object.keys(value).length > 0),
});
export const invoiceIdSchema = z.object({ params: z.object({ invoiceId: objectId }) });
export const invoiceListSchema = z.object({
  query: z.object({
    ...pagination,
    search: optionalText(100),
    client: optionalObjectId,
    project: optionalObjectId,
    department: optionalObjectId,
    status: z.enum(Object.values(INVOICE_STATUSES)).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
});

export const recordPaymentSchema = z.object({
  params: z.object({ invoiceId: objectId }),
  body: z.object({
    amount: z.coerce.number().positive().max(1_000_000_000),
    paidAt: z.coerce.date(),
    method: z.enum(Object.values(PAYMENT_METHODS)),
    reference: optionalText(180),
    notes: optionalText(2000),
  }),
});
export const paymentListSchema = z.object({
  query: z.object({
    ...pagination,
    invoice: optionalObjectId,
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
});
export const voidPaymentSchema = z.object({
  params: z.object({ paymentId: objectId }),
  body: z.object({ reason: z.string().trim().min(3).max(1000) }),
});

export const expenseListSchema = z.object({
  query: z.object({
    ...pagination,
    employee: optionalObjectId,
    department: optionalObjectId,
    project: optionalObjectId,
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    status: z.enum(Object.values(EXPENSE_STATUSES)).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
});
export const createExpenseSchema = z.object({
  body: z.object({
    project: optionalObjectId,
    category: z.enum(EXPENSE_CATEGORIES),
    merchant: z.string().trim().min(1).max(180),
    expenseDate: z.coerce.date(),
    amount: z.coerce.number().positive().max(1_000_000_000),
    currency: currency.default('USD'),
    description: z.string().trim().min(3).max(2000),
    receiptDocument: optionalObjectId,
  }),
});
export const reviewExpenseSchema = z.object({
  params: z.object({ expenseId: objectId }),
  body: z.object({
    decision: z.enum([
      EXPENSE_STATUSES.APPROVED,
      EXPENSE_STATUSES.REJECTED,
      EXPENSE_STATUSES.REIMBURSED,
    ]),
    note: optionalText(1000),
  }),
});

const component = z.object({
  label: z.string().trim().min(1).max(120),
  amount: money,
});
export const payrollListSchema = z.object({
  query: z.object({
    ...pagination,
    employee: optionalObjectId,
    period: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
    status: z.enum(Object.values(PAYROLL_STATUSES)).optional(),
  }),
});
export const createPayrollSchema = z.object({
  body: z.object({
    employee: objectId,
    period: z.string().regex(/^\d{4}-\d{2}$/),
    currency: currency.default('USD'),
    baseSalary: money,
    allowances: z.array(component).max(30).default([]),
    deductions: z.array(component).max(30).default([]),
    notes: optionalText(2000),
  }),
});
export const updatePayrollStatusSchema = z.object({
  params: z.object({ payrollId: objectId }),
  body: z.object({ status: z.enum([PAYROLL_STATUSES.APPROVED, PAYROLL_STATUSES.PAID]) }),
});
export const payrollIdSchema = z.object({ params: z.object({ payrollId: objectId }) });

export const documentListSchema = z.object({
  query: z.object({
    ...pagination,
    search: optionalText(100),
    category: z.enum(DOCUMENT_CATEGORIES).optional(),
    entityType: z.enum(DOCUMENT_ENTITY_TYPES).optional(),
    entityId: optionalObjectId,
    visibility: z.enum(Object.values(DOCUMENT_VISIBILITIES)).optional(),
  }),
});
export const uploadDocumentSchema = z.object({
  query: z
    .object({
      title: z.string().trim().min(1).max(180),
      category: z.enum(DOCUMENT_CATEGORIES),
      entityType: z.enum(DOCUMENT_ENTITY_TYPES).optional(),
      entityId: optionalObjectId,
      owner: optionalObjectId,
      department: optionalObjectId,
      visibility: z.enum(Object.values(DOCUMENT_VISIBILITIES)).default('entity'),
    })
    .refine((value) => value.visibility !== 'entity' || (value.entityType && value.entityId), {
      message: 'Entity documents require an entity type and ID',
      path: ['entityId'],
    }),
});
export const documentIdSchema = z.object({ params: z.object({ documentId: objectId }) });

export const reportQuerySchema = z.object({
  params: z.object({ reportType: z.enum(['finance', 'sales', 'projects', 'workforce']) }),
  query: z.object({
    from: z.coerce.date(),
    to: z.coerce.date(),
    department: optionalObjectId,
    project: optionalObjectId,
    employee: optionalObjectId,
  }),
});
