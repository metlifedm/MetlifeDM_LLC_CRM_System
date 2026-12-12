import {
  createExpense,
  createInvoice,
  createPayroll,
  getInvoice,
  getPayroll,
  issueInvoice,
  listExpenses,
  listInvoices,
  listPayments,
  listPayroll,
  recordPayment,
  reviewExpense,
  updateInvoice,
  updatePayrollStatus,
  voidPayment,
} from '../services/finance.service.js';
import { createInvoicePdf, createPayslipPdf, createReportPdf } from '../services/pdf.service.js';
import { generateReport, reportToCsv } from '../services/report.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listInvoicesController = asyncHandler(async (request, response) => {
  response
    .status(200)
    .json({ success: true, data: await listInvoices(request.validatedQuery, request.user) });
});
export const getInvoiceController = asyncHandler(async (request, response) => {
  const invoice = await getInvoice(request.params.invoiceId, request.user);
  response.status(200).json({ success: true, data: { invoice } });
});
export const createInvoiceController = asyncHandler(async (request, response) => {
  const invoice = await createInvoice(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { invoice } });
});
export const updateInvoiceController = asyncHandler(async (request, response) => {
  const invoice = await updateInvoice(
    request.params.invoiceId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { invoice } });
});
export const issueInvoiceController = asyncHandler(async (request, response) => {
  const invoice = await issueInvoice(
    request.params.invoiceId,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { invoice } });
});
export const invoicePdfController = asyncHandler(async (request, response) => {
  const invoice = await getInvoice(request.params.invoiceId, request.user);
  const pdf = await createInvoicePdf(invoice);
  response.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${invoice.invoiceNumber}.pdf"`,
    'Content-Length': pdf.length,
  });
  response.send(pdf);
});
export const listPaymentsController = asyncHandler(async (request, response) => {
  response
    .status(200)
    .json({ success: true, data: await listPayments(request.validatedQuery, request.user) });
});
export const recordPaymentController = asyncHandler(async (request, response) => {
  const payment = await recordPayment(
    request.params.invoiceId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { payment } });
});
export const voidPaymentController = asyncHandler(async (request, response) => {
  const payment = await voidPayment(
    request.params.paymentId,
    request.body.reason,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { payment } });
});
export const listExpensesController = asyncHandler(async (request, response) => {
  response
    .status(200)
    .json({ success: true, data: await listExpenses(request.validatedQuery, request.user) });
});
export const createExpenseController = asyncHandler(async (request, response) => {
  const expense = await createExpense(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { expense } });
});
export const reviewExpenseController = asyncHandler(async (request, response) => {
  const expense = await reviewExpense(
    request.params.expenseId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { expense } });
});
export const listPayrollController = asyncHandler(async (request, response) => {
  response
    .status(200)
    .json({ success: true, data: await listPayroll(request.validatedQuery, request.user) });
});
export const createPayrollController = asyncHandler(async (request, response) => {
  const payroll = await createPayroll(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { payroll } });
});
export const updatePayrollStatusController = asyncHandler(async (request, response) => {
  const payroll = await updatePayrollStatus(
    request.params.payrollId,
    request.body.status,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { payroll } });
});
export const payslipPdfController = asyncHandler(async (request, response) => {
  const payroll = await getPayroll(request.params.payrollId, request.user);
  const pdf = await createPayslipPdf(payroll);
  response.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${payroll.payrollNumber}.pdf"`,
    'Content-Length': pdf.length,
  });
  response.send(pdf);
});

export const reportController = asyncHandler(async (request, response) => {
  const report = await generateReport(
    request.params.reportType,
    request.validatedQuery,
    request.user,
  );
  response.status(200).json({ success: true, data: { report } });
});
export const reportCsvController = asyncHandler(async (request, response) => {
  const report = await generateReport(
    request.params.reportType,
    request.validatedQuery,
    request.user,
  );
  const csv = reportToCsv(report);
  response.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${report.type}-${report.from}-${report.to}.csv"`,
  });
  response.send(`\ufeff${csv}`);
});
export const reportPdfController = asyncHandler(async (request, response) => {
  const report = await generateReport(
    request.params.reportType,
    request.validatedQuery,
    request.user,
  );
  const pdf = await createReportPdf(report);
  response.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${report.type}-${report.from}-${report.to}.pdf"`,
    'Content-Length': pdf.length,
  });
  response.send(pdf);
});
