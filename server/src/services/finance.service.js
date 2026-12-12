import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { NOTIFICATION_TYPES } from '../constants/communication.constants.js';
import {
  EXPENSE_STATUSES,
  INVOICE_STATUSES,
  PAYROLL_STATUSES,
} from '../constants/finance.constants.js';
import { Client } from '../models/client.model.js';
import { Document } from '../models/document.model.js';
import { Expense } from '../models/expense.model.js';
import { Invoice } from '../models/invoice.model.js';
import { Payment } from '../models/payment.model.js';
import { PayrollRecord } from '../models/payroll-record.model.js';
import { Project } from '../models/project.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { clientScope } from './work-access.service.js';
import {
  invoiceScope,
  expenseScope,
  payrollScope,
  canManageFinanceDepartment,
} from './finance-access.service.js';
import { hasPermission } from './permission.service.js';
import { nextSequence } from './sequence.service.js';
import { recordAuditEvent } from './audit.service.js';
import { createNotifications } from './notification.service.js';
import { assignedDepartmentIds, idOf } from './organization-access.service.js';

const invoicePopulate = [
  { path: 'client', select: 'clientNumber name companyName primaryContact address country' },
  { path: 'project', select: 'projectNumber name status' },
  { path: 'department', select: 'name code' },
  { path: 'createdBy', select: 'firstName lastName employeeId' },
];
const paymentPopulate = [
  { path: 'invoice', select: 'invoiceNumber total balance status' },
  { path: 'client', select: 'clientNumber name' },
  { path: 'recordedBy', select: 'firstName lastName employeeId' },
];
const expensePopulate = [
  { path: 'submittedBy', select: 'firstName lastName employeeId jobTitle' },
  { path: 'department', select: 'name code' },
  { path: 'project', select: 'projectNumber name' },
  { path: 'receiptDocument', select: 'documentNumber title originalName' },
  { path: 'reviewedBy', select: 'firstName lastName employeeId' },
];
const payrollPopulate = [
  { path: 'employee', select: 'firstName lastName employeeId jobTitle' },
  { path: 'department', select: 'name code' },
  { path: 'approvedBy', select: 'firstName lastName employeeId' },
];

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateInvoice(input, amountPaid = 0) {
  const lineItems = input.lineItems.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = roundMoney(item.unitPrice);
    return {
      description: item.description,
      quantity,
      unitPrice,
      amount: roundMoney(quantity * unitPrice),
    };
  });
  const subtotal = roundMoney(lineItems.reduce((total, item) => total + item.amount, 0));
  const taxAmount = roundMoney(subtotal * ((input.taxRate ?? 0) / 100));
  const discountAmount = roundMoney(input.discountAmount ?? 0);
  if (discountAmount > subtotal + taxAmount)
    throw new AppError('Discount cannot exceed invoice charges', {
      statusCode: 422,
      code: 'INVALID_INVOICE_DISCOUNT',
    });
  const total = roundMoney(subtotal + taxAmount - discountAmount);
  return {
    lineItems,
    subtotal,
    taxAmount,
    discountAmount,
    total,
    balance: roundMoney(total - amountPaid),
  };
}

function paymentLedger(total, amountPaid, amount, operation = 'record') {
  const currentPaid = roundMoney(amountPaid);
  const paymentAmount = roundMoney(amount);
  const currentBalance = roundMoney(total - currentPaid);
  if (operation === 'record' && paymentAmount > currentBalance)
    throw new AppError('Payment cannot exceed the outstanding balance', {
      statusCode: 422,
      code: 'PAYMENT_EXCEEDS_BALANCE',
    });
  if (operation === 'void' && paymentAmount > currentPaid)
    throw new AppError('Payment reversal exceeds the recorded paid amount', {
      statusCode: 409,
      code: 'INVALID_PAYMENT_REVERSAL',
    });
  const nextPaid = roundMoney(
    operation === 'void' ? currentPaid - paymentAmount : currentPaid + paymentAmount,
  );
  const balance = roundMoney(total - nextPaid);
  return {
    amountPaid: nextPaid,
    balance,
    status:
      balance === 0
        ? INVOICE_STATUSES.PAID
        : nextPaid > 0
          ? INVOICE_STATUSES.PARTIALLY_PAID
          : INVOICE_STATUSES.SENT,
  };
}

function page(query, total) {
  return {
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

function regex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function publicInvoice(invoice) {
  const value = invoice.toJSON ? invoice.toJSON() : invoice;
  if (
    [INVOICE_STATUSES.SENT, INVOICE_STATUSES.PARTIALLY_PAID].includes(value.status) &&
    value.balance > 0 &&
    new Date(value.dueDate) < new Date()
  )
    value.status = INVOICE_STATUSES.OVERDUE;
  return value;
}

async function validateInvoiceReferences(input, user) {
  const client = await Client.findOne({
    $and: [{ _id: input.client, archivedAt: null }, clientScope(user)],
  });
  if (!client)
    throw new AppError('Client is not available in your scope', {
      statusCode: 422,
      code: 'INVALID_CLIENT',
    });
  let project;
  if (input.project) {
    project = await Project.findOne({
      _id: input.project,
      client: client._id,
      archivedAt: null,
    });
    if (!project)
      throw new AppError('Project does not belong to this client', {
        statusCode: 422,
        code: 'INVALID_PROJECT',
      });
    if (!canManageFinanceDepartment(user, project.department))
      throw new AppError('Project is outside your finance scope', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
  }
  return { client, project };
}

export async function listInvoices(query, user) {
  const filters = [invoiceScope(user), { archivedAt: null }];
  if (query.search) filters.push({ invoiceNumber: regex(query.search) });
  if (query.client) filters.push({ client: query.client });
  if (query.project) filters.push({ project: query.project });
  if (query.department) filters.push({ department: query.department });
  if (query.status) filters.push({ status: query.status });
  if (query.from || query.to)
    filters.push({
      issueDate: {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lte: query.to } : {}),
      },
    });
  const filter = { $and: filters };
  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .sort({ issueDate: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(invoicePopulate),
    Invoice.countDocuments(filter),
  ]);
  return { invoices: invoices.map(publicInvoice), pagination: page(query, total) };
}

export async function getInvoice(id, user) {
  const invoice = await Invoice.findOne({
    $and: [{ _id: id, archivedAt: null }, invoiceScope(user)],
  }).populate(invoicePopulate);
  if (!invoice)
    throw new AppError('Invoice was not found', { statusCode: 404, code: 'INVOICE_NOT_FOUND' });
  return invoice;
}

export async function createInvoice(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.INVOICES_CREATE))
    throw new AppError('You cannot create invoices', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const { client, project } = await validateInvoiceReferences(input, user);
  const calculated = calculateInvoice(input);
  const invoice = await Invoice.create({
    ...input,
    ...calculated,
    invoiceNumber: await nextSequence('invoice', 'INV'),
    department: project?.department ?? client.department,
    createdBy: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'invoice.created',
    targetType: 'Invoice',
    targetId: invoice._id,
    metadata: { total: invoice.total, currency: invoice.currency },
    ...context,
  });
  return publicInvoice(await invoice.populate(invoicePopulate));
}

export async function updateInvoice(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.INVOICES_UPDATE_DEPARTMENT))
    throw new AppError('You cannot update invoices', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const invoice = await Invoice.findOne({
    $and: [{ _id: id, archivedAt: null }, invoiceScope(user)],
  });
  if (!invoice)
    throw new AppError('Invoice was not found', { statusCode: 404, code: 'INVOICE_NOT_FOUND' });
  if (invoice.status !== INVOICE_STATUSES.DRAFT)
    throw new AppError('Only draft invoices can be edited', {
      statusCode: 409,
      code: 'INVOICE_NOT_DRAFT',
    });
  const merged = {
    client: input.client ?? invoice.client,
    project: Object.hasOwn(input, 'project') ? input.project : invoice.project,
    issueDate: input.issueDate ?? invoice.issueDate,
    dueDate: input.dueDate ?? invoice.dueDate,
    currency: input.currency ?? invoice.currency,
    lineItems: input.lineItems ?? invoice.lineItems,
    taxRate: input.taxRate ?? invoice.taxRate,
    discountAmount: input.discountAmount ?? invoice.discountAmount,
  };
  if (merged.dueDate < merged.issueDate)
    throw new AppError('Due date cannot be before issue date', {
      statusCode: 422,
      code: 'INVALID_INVOICE_DATES',
    });
  const { client, project } = await validateInvoiceReferences(merged, user);
  Object.assign(invoice, input, calculateInvoice(merged), {
    department: project?.department ?? client.department,
  });
  await invoice.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'invoice.updated',
    targetType: 'Invoice',
    targetId: invoice._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  return publicInvoice(await invoice.populate(invoicePopulate));
}

export async function issueInvoice(id, user, context) {
  if (!hasPermission(user, PERMISSIONS.INVOICES_ISSUE))
    throw new AppError('You cannot issue invoices', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const invoice = await Invoice.findOne({
    $and: [{ _id: id, archivedAt: null }, invoiceScope(user)],
  });
  if (!invoice)
    throw new AppError('Invoice was not found', { statusCode: 404, code: 'INVOICE_NOT_FOUND' });
  if (invoice.status !== INVOICE_STATUSES.DRAFT)
    throw new AppError('Only draft invoices can be issued', {
      statusCode: 409,
      code: 'INVOICE_NOT_DRAFT',
    });
  invoice.status = INVOICE_STATUSES.SENT;
  invoice.issuedAt = new Date();
  await invoice.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'invoice.issued',
    targetType: 'Invoice',
    targetId: invoice._id,
    metadata: { total: invoice.total },
    ...context,
  });
  return publicInvoice(await invoice.populate(invoicePopulate));
}

export async function recordPayment(invoiceId, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.PAYMENTS_RECORD_DEPARTMENT))
    throw new AppError('You cannot record payments', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const session = await mongoose.startSession();
  let payment;
  try {
    await session.withTransaction(async () => {
      const invoice = await Invoice.findOne({
        $and: [{ _id: invoiceId, archivedAt: null }, invoiceScope(user)],
      }).session(session);
      if (!invoice)
        throw new AppError('Invoice was not found', { statusCode: 404, code: 'INVOICE_NOT_FOUND' });
      if (
        ![
          INVOICE_STATUSES.SENT,
          INVOICE_STATUSES.PARTIALLY_PAID,
          INVOICE_STATUSES.OVERDUE,
        ].includes(invoice.status)
      )
        throw new AppError('Payments can only be recorded against issued invoices', {
          statusCode: 409,
          code: 'INVOICE_NOT_PAYABLE',
        });
      const nextLedger = paymentLedger(invoice.total, invoice.amountPaid, input.amount, 'record');
      const [created] = await Payment.create(
        [
          {
            ...input,
            paymentNumber: await nextSequence('payment', 'PAY', session),
            invoice: invoice._id,
            client: invoice.client,
            project: invoice.project,
            department: invoice.department,
            currency: invoice.currency,
            recordedBy: user._id,
          },
        ],
        { session },
      );
      payment = created;
      Object.assign(invoice, nextLedger);
      await invoice.save({ session });
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'payment.recorded',
    targetType: 'Payment',
    targetId: payment._id,
    metadata: { amount: payment.amount, invoiceId },
    ...context,
  });
  return payment.populate(paymentPopulate);
}

export async function listPayments(query, user) {
  const filters = [invoiceScope(user)];
  if (query.invoice) filters.push({ invoice: query.invoice });
  if (query.from || query.to)
    filters.push({
      paidAt: {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lte: query.to } : {}),
      },
    });
  const filter = { $and: filters };
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ paidAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(paymentPopulate),
    Payment.countDocuments(filter),
  ]);
  return { payments, pagination: page(query, total) };
}

export async function voidPayment(id, reason, user, context) {
  if (!hasPermission(user, PERMISSIONS.PAYMENTS_VOID))
    throw new AppError('You cannot void payments', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const session = await mongoose.startSession();
  let payment;
  try {
    await session.withTransaction(async () => {
      payment = await Payment.findOne({ _id: id, voidedAt: null }).session(session);
      if (!payment)
        throw new AppError('Payment was not found', { statusCode: 404, code: 'PAYMENT_NOT_FOUND' });
      const invoice = await Invoice.findById(payment.invoice).session(session);
      if (!invoice)
        throw new AppError('Payment invoice was not found', {
          statusCode: 409,
          code: 'PAYMENT_INVOICE_MISSING',
        });
      payment.voidedAt = new Date();
      payment.voidedBy = user._id;
      payment.voidReason = reason;
      Object.assign(
        invoice,
        paymentLedger(invoice.total, invoice.amountPaid, payment.amount, 'void'),
      );
      await Promise.all([payment.save({ session }), invoice.save({ session })]);
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'payment.voided',
    targetType: 'Payment',
    targetId: payment._id,
    metadata: { reason },
    ...context,
  });
  return payment.populate(paymentPopulate);
}

export async function listExpenses(query, user) {
  const filters = [expenseScope(user), { archivedAt: null }];
  for (const key of ['employee', 'department', 'project', 'category', 'status']) {
    if (query[key]) filters.push({ [key === 'employee' ? 'submittedBy' : key]: query[key] });
  }
  if (query.from || query.to)
    filters.push({
      expenseDate: {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lte: query.to } : {}),
      },
    });
  const filter = { $and: filters };
  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .sort({ expenseDate: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(expensePopulate),
    Expense.countDocuments(filter),
  ]);
  return { expenses, pagination: page(query, total) };
}

export async function createExpense(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.EXPENSES_CREATE_SELF))
    throw new AppError('You cannot submit expenses', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  if (
    input.project &&
    !(await Project.exists({
      _id: input.project,
      $or: [{ members: user._id }, { manager: user._id }],
      archivedAt: null,
    }))
  )
    throw new AppError('Project is not available for this expense', {
      statusCode: 422,
      code: 'INVALID_PROJECT',
    });
  if (
    input.receiptDocument &&
    !(await Document.exists({ _id: input.receiptDocument, uploadedBy: user._id, archivedAt: null }))
  )
    throw new AppError('Receipt document is unavailable', {
      statusCode: 422,
      code: 'INVALID_RECEIPT_DOCUMENT',
    });
  const expense = await Expense.create({
    ...input,
    expenseNumber: await nextSequence('expense', 'EXP'),
    submittedBy: user._id,
    department: user.department,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'expense.submitted',
    targetType: 'Expense',
    targetId: expense._id,
    metadata: { amount: expense.amount, currency: expense.currency },
    ...context,
  });
  const reviewers = await User.find({
    archivedAt: null,
    $or: [
      { role: USER_ROLES.CEO },
      {
        role: USER_ROLES.SUPERVISOR,
        $or: [{ department: user.department }, { authorizedDepartments: user.department }],
      },
    ],
  }).distinct('_id');
  await createNotifications({
    recipients: reviewers.filter((id) => idOf(id) !== idOf(user)),
    type: NOTIFICATION_TYPES.FINANCE,
    title: `Expense submitted by ${user.fullName}`,
    body: `${expense.expenseNumber}: ${expense.currency} ${expense.amount.toFixed(2)}`,
    link: '/finance',
    entityType: 'Expense',
    entityId: expense._id,
  });
  return expense.populate(expensePopulate);
}

export async function reviewExpense(id, input, user, context) {
  const expense = await Expense.findById(id);
  if (!expense)
    throw new AppError('Expense was not found', { statusCode: 404, code: 'EXPENSE_NOT_FOUND' });
  if (input.decision === EXPENSE_STATUSES.REIMBURSED) {
    if (!hasPermission(user, PERMISSIONS.EXPENSES_REIMBURSE))
      throw new AppError('Only finance administration can mark reimbursement', {
        statusCode: 403,
        code: 'PERMISSION_DENIED',
      });
    if (expense.status !== EXPENSE_STATUSES.APPROVED)
      throw new AppError('Only approved expenses can be reimbursed', {
        statusCode: 409,
        code: 'EXPENSE_NOT_APPROVED',
      });
    expense.status = input.decision;
    expense.reimbursedAt = new Date();
  } else {
    const allowed =
      hasPermission(user, PERMISSIONS.EXPENSES_READ_ANY) ||
      (hasPermission(user, PERMISSIONS.EXPENSES_REVIEW_DEPARTMENT) &&
        assignedDepartmentIds(user).includes(idOf(expense.department)));
    if (!allowed)
      throw new AppError('You cannot review this expense', {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      });
    if (idOf(expense.submittedBy) === idOf(user))
      throw new AppError('You cannot review your own expense', {
        statusCode: 403,
        code: 'SELF_REVIEW_DENIED',
      });
    if (expense.status !== EXPENSE_STATUSES.PENDING)
      throw new AppError('Only pending expenses can be reviewed', {
        statusCode: 409,
        code: 'EXPENSE_ALREADY_REVIEWED',
      });
    expense.status = input.decision;
  }
  expense.reviewedBy = user._id;
  expense.reviewedAt = new Date();
  expense.reviewNote = input.note;
  await expense.save();
  await recordAuditEvent({
    actor: user._id,
    action: `expense.${input.decision}`,
    targetType: 'Expense',
    targetId: expense._id,
    metadata: { amount: expense.amount },
    ...context,
  });
  await createNotifications({
    recipients: [expense.submittedBy],
    type: NOTIFICATION_TYPES.FINANCE,
    title: `Expense ${input.decision}`,
    body: input.note || `${expense.expenseNumber} is now ${input.decision}.`,
    link: '/finance',
    entityType: 'Expense',
    entityId: expense._id,
  });
  return expense.populate(expensePopulate);
}

function payrollTotals(input) {
  const allowanceTotal = roundMoney(input.allowances.reduce((sum, item) => sum + item.amount, 0));
  const totalDeductions = roundMoney(input.deductions.reduce((sum, item) => sum + item.amount, 0));
  const grossPay = roundMoney(input.baseSalary + allowanceTotal);
  if (totalDeductions > grossPay)
    throw new AppError('Deductions cannot exceed gross pay', {
      statusCode: 422,
      code: 'INVALID_PAYROLL_DEDUCTIONS',
    });
  return { grossPay, totalDeductions, netPay: roundMoney(grossPay - totalDeductions) };
}

export async function listPayroll(query, user) {
  const filters = [payrollScope(user), { archivedAt: null }];
  if (query.employee) filters.push({ employee: query.employee });
  if (query.period) filters.push({ period: query.period });
  if (query.status) filters.push({ status: query.status });
  const filter = { $and: filters };
  const [records, total] = await Promise.all([
    PayrollRecord.find(filter)
      .sort({ period: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(payrollPopulate),
    PayrollRecord.countDocuments(filter),
  ]);
  return { records, pagination: page(query, total) };
}

export async function getPayroll(id, user) {
  const record = await PayrollRecord.findOne({
    $and: [{ _id: id, archivedAt: null }, payrollScope(user)],
  }).populate(payrollPopulate);
  if (!record)
    throw new AppError('Payroll record was not found', {
      statusCode: 404,
      code: 'PAYROLL_NOT_FOUND',
    });
  return record;
}

export async function createPayroll(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.PAYROLL_MANAGE))
    throw new AppError('You cannot manage payroll', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const employee = await User.findOne({ _id: input.employee, archivedAt: null });
  if (!employee)
    throw new AppError('Employee was not found', { statusCode: 422, code: 'EMPLOYEE_NOT_FOUND' });
  const record = await PayrollRecord.create({
    ...input,
    ...payrollTotals(input),
    payrollNumber: await nextSequence('payroll', 'PRL'),
    department: employee.department,
    createdBy: user._id,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'payroll.created',
    targetType: 'PayrollRecord',
    targetId: record._id,
    metadata: { employee: input.employee, period: input.period, netPay: record.netPay },
    ...context,
  });
  return record.populate(payrollPopulate);
}

export async function updatePayrollStatus(id, status, user, context) {
  if (!hasPermission(user, PERMISSIONS.PAYROLL_MANAGE))
    throw new AppError('You cannot manage payroll', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const record = await PayrollRecord.findById(id);
  if (!record)
    throw new AppError('Payroll record was not found', {
      statusCode: 404,
      code: 'PAYROLL_NOT_FOUND',
    });
  if (
    (status === PAYROLL_STATUSES.APPROVED && record.status !== PAYROLL_STATUSES.DRAFT) ||
    (status === PAYROLL_STATUSES.PAID && record.status !== PAYROLL_STATUSES.APPROVED)
  )
    throw new AppError('Invalid payroll status transition', {
      statusCode: 409,
      code: 'INVALID_PAYROLL_TRANSITION',
    });
  record.status = status;
  if (status === PAYROLL_STATUSES.APPROVED) {
    record.approvedBy = user._id;
    record.approvedAt = new Date();
  }
  if (status === PAYROLL_STATUSES.PAID) record.paidAt = new Date();
  await record.save();
  await recordAuditEvent({
    actor: user._id,
    action: `payroll.${status}`,
    targetType: 'PayrollRecord',
    targetId: record._id,
    ...context,
  });
  await createNotifications({
    recipients: [record.employee],
    type: NOTIFICATION_TYPES.FINANCE,
    title: `Payroll ${status}: ${record.period}`,
    body: `Your payroll record ${record.payrollNumber} is ${status}.`,
    link: '/finance',
    entityType: 'PayrollRecord',
    entityId: record._id,
  });
  return record.populate(payrollPopulate);
}

export const financeInternals = { calculateInvoice, paymentLedger, payrollTotals, roundMoney };
