import { Router } from 'express';
import {
  createExpenseController,
  createInvoiceController,
  createPayrollController,
  getInvoiceController,
  invoicePdfController,
  issueInvoiceController,
  listExpensesController,
  listInvoicesController,
  listPaymentsController,
  listPayrollController,
  payslipPdfController,
  recordPaymentController,
  reviewExpenseController,
  updateInvoiceController,
  updatePayrollStatusController,
  voidPaymentController,
} from '../controllers/finance.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createExpenseSchema,
  createInvoiceSchema,
  createPayrollSchema,
  expenseListSchema,
  invoiceIdSchema,
  invoiceListSchema,
  paymentListSchema,
  payrollIdSchema,
  payrollListSchema,
  recordPaymentSchema,
  reviewExpenseSchema,
  updateInvoiceSchema,
  updatePayrollStatusSchema,
  voidPaymentSchema,
} from '../validation/finance.schemas.js';

export const financeRouter = Router();
financeRouter.use(authenticate, requirePasswordChangeComplete);
financeRouter.get('/invoices', validate(invoiceListSchema), listInvoicesController);
financeRouter.post('/invoices', validate(createInvoiceSchema), createInvoiceController);
financeRouter.get('/invoices/:invoiceId', validate(invoiceIdSchema), getInvoiceController);
financeRouter.patch('/invoices/:invoiceId', validate(updateInvoiceSchema), updateInvoiceController);
financeRouter.post('/invoices/:invoiceId/issue', validate(invoiceIdSchema), issueInvoiceController);
financeRouter.get('/invoices/:invoiceId/pdf', validate(invoiceIdSchema), invoicePdfController);
financeRouter.post(
  '/invoices/:invoiceId/payments',
  validate(recordPaymentSchema),
  recordPaymentController,
);
financeRouter.get('/payments', validate(paymentListSchema), listPaymentsController);
financeRouter.post('/payments/:paymentId/void', validate(voidPaymentSchema), voidPaymentController);
financeRouter.get('/expenses', validate(expenseListSchema), listExpensesController);
financeRouter.post('/expenses', validate(createExpenseSchema), createExpenseController);
financeRouter.post(
  '/expenses/:expenseId/review',
  validate(reviewExpenseSchema),
  reviewExpenseController,
);
financeRouter.get('/payroll', validate(payrollListSchema), listPayrollController);
financeRouter.post('/payroll', validate(createPayrollSchema), createPayrollController);
financeRouter.patch(
  '/payroll/:payrollId/status',
  validate(updatePayrollStatusSchema),
  updatePayrollStatusController,
);
financeRouter.get('/payroll/:payrollId/pdf', validate(payrollIdSchema), payslipPdfController);
