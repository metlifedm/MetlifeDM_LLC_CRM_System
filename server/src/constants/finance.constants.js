export const INVOICE_STATUSES = Object.freeze({
  DRAFT: 'draft',
  SENT: 'sent',
  PARTIALLY_PAID: 'partially_paid',
  PAID: 'paid',
  OVERDUE: 'overdue',
  VOID: 'void',
});

export const PAYMENT_METHODS = Object.freeze({
  BANK_TRANSFER: 'bank_transfer',
  CARD_EXTERNAL: 'card_external',
  CASH: 'cash',
  CHECK: 'check',
  OTHER: 'other',
});

export const EXPENSE_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  REIMBURSED: 'reimbursed',
});

export const EXPENSE_CATEGORIES = Object.freeze([
  'software',
  'advertising',
  'travel',
  'office',
  'contractor',
  'utilities',
  'training',
  'other',
]);

export const PAYROLL_STATUSES = Object.freeze({
  DRAFT: 'draft',
  APPROVED: 'approved',
  PAID: 'paid',
});

export const DOCUMENT_VISIBILITIES = Object.freeze({
  PRIVATE: 'private',
  ENTITY: 'entity',
  DEPARTMENT: 'department',
  COMPANY: 'company',
});

export const DOCUMENT_CATEGORIES = Object.freeze([
  'employee',
  'contract',
  'client',
  'project',
  'deliverable',
  'invoice',
  'expense',
  'payroll',
  'general',
]);

export const DOCUMENT_ENTITY_TYPES = Object.freeze([
  'User',
  'Client',
  'Project',
  'Invoice',
  'Expense',
  'PayrollRecord',
]);
