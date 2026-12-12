import { PERMISSIONS } from '../constants/auth.constants.js';
import { Attendance } from '../models/attendance.model.js';
import { Client } from '../models/client.model.js';
import { Expense } from '../models/expense.model.js';
import { Invoice } from '../models/invoice.model.js';
import { Lead } from '../models/lead.model.js';
import { LeaveRequest } from '../models/leave-request.model.js';
import { Payment } from '../models/payment.model.js';
import { PayrollRecord } from '../models/payroll-record.model.js';
import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import {
  expenseScope,
  invoiceScope,
  payrollScope,
  reportEmployeeScope,
} from './finance-access.service.js';
import { workforceScope, leaveScope } from './hr-access.service.js';
import { hasPermission } from './permission.service.js';
import { clientScope, leadScope, projectScope, taskScope } from './work-access.service.js';

function range(query) {
  const from = new Date(query.from);
  const to = new Date(query.to);
  to.setUTCHours(23, 59, 59, 999);
  if (to < from)
    throw new AppError('Report end date cannot be before start date', {
      statusCode: 422,
      code: 'INVALID_REPORT_RANGE',
    });
  if (to.getTime() - from.getTime() > 366 * 86_400_000)
    throw new AppError('Report ranges cannot exceed 366 days', {
      statusCode: 422,
      code: 'REPORT_RANGE_TOO_LARGE',
    });
  return { from, to };
}

function sumByCurrency(rows, amountField) {
  const values = new Map();
  rows.forEach((row) =>
    values.set(row.currency, (values.get(row.currency) ?? 0) + Number(row[amountField] ?? 0)),
  );
  return [...values].map(([currency, amount]) => ({
    currency,
    amount: Math.round(amount * 100) / 100,
  }));
}

function scopeFilters(query) {
  return [
    ...(query.department ? [{ department: query.department }] : []),
    ...(query.project ? [{ project: query.project }] : []),
  ];
}

async function financeReport(query, user) {
  if (
    !hasPermission(user, PERMISSIONS.REPORTS_READ_ANY) &&
    !hasPermission(user, PERMISSIONS.REPORTS_READ_DEPARTMENT)
  )
    throw new AppError('Financial reports are restricted to management', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const { from, to } = range(query);
  const extra = scopeFilters(query);
  const [invoices, payments, expenses, payroll] = await Promise.all([
    Invoice.find({
      $and: [
        invoiceScope(user),
        { issueDate: { $gte: from, $lte: to }, archivedAt: null },
        ...extra,
      ],
      status: { $ne: 'void' },
    })
      .select('invoiceNumber currency total balance status client project issueDate')
      .populate('client', 'name')
      .populate('project', 'name')
      .lean(),
    Payment.find({
      $and: [invoiceScope(user), { paidAt: { $gte: from, $lte: to }, voidedAt: null }, ...extra],
    })
      .select('paymentNumber currency amount paidAt invoice project')
      .lean(),
    Expense.find({
      $and: [
        expenseScope(user),
        {
          expenseDate: { $gte: from, $lte: to },
          status: { $in: ['approved', 'reimbursed'] },
          archivedAt: null,
        },
        ...extra,
      ],
    })
      .select('expenseNumber currency amount expenseDate category project')
      .lean(),
    hasPermission(user, PERMISSIONS.PAYROLL_MANAGE) && !query.project
      ? PayrollRecord.find({
          $and: [
            payrollScope(user),
            { status: { $in: ['approved', 'paid'] }, archivedAt: null },
            ...(query.department ? [{ department: query.department }] : []),
          ],
          period: { $gte: from.toISOString().slice(0, 7), $lte: to.toISOString().slice(0, 7) },
        })
          .select('payrollNumber currency netPay period')
          .lean()
      : [],
  ]);
  const billed = sumByCurrency(invoices, 'total');
  const collected = sumByCurrency(payments, 'amount');
  const spent = sumByCurrency(expenses, 'amount');
  const payrollCost = sumByCurrency(payroll, 'netPay');
  const currencies = [
    ...new Set([...billed, ...collected, ...spent, ...payrollCost].map((item) => item.currency)),
  ];
  const currencyBreakdown = currencies.map((currency) => {
    const value = (list) => list.find((item) => item.currency === currency)?.amount ?? 0;
    const revenue = value(collected);
    const expensesValue = value(spent);
    const payrollValue = value(payrollCost);
    return {
      currency,
      billed: value(billed),
      collected: revenue,
      expenses: expensesValue,
      payroll: payrollValue,
      net: Math.round((revenue - expensesValue - payrollValue) * 100) / 100,
    };
  });
  return {
    type: 'finance',
    title: 'Financial summary',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    metrics: {
      invoices: invoices.length,
      payments: payments.length,
      approved_expenses: expenses.length,
      payroll_records: payroll.length,
    },
    currencyBreakdown,
    rows: invoices.map((invoice) => ({
      reference: invoice.invoiceNumber,
      date: invoice.issueDate.toISOString().slice(0, 10),
      client: invoice.client?.name ?? '',
      project: invoice.project?.name ?? '',
      currency: invoice.currency,
      total: invoice.total,
      balance: invoice.balance,
      status: invoice.status,
    })),
  };
}

async function salesReport(query, user) {
  if (
    !hasPermission(user, PERMISSIONS.REPORTS_READ_ANY) &&
    !hasPermission(user, PERMISSIONS.REPORTS_READ_DEPARTMENT)
  )
    throw new AppError('Sales reports are restricted to management', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const { from, to } = range(query);
  const departmentFilter = query.department ? [{ department: query.department }] : [];
  const [leads, clients] = await Promise.all([
    Lead.find({
      $and: [
        leadScope(user),
        { createdAt: { $gte: from, $lte: to }, archivedAt: null },
        ...departmentFilter,
      ],
    })
      .select('leadNumber title companyName stage source estimatedValue currency createdAt')
      .lean(),
    Client.find({
      $and: [
        clientScope(user),
        { createdAt: { $gte: from, $lte: to }, archivedAt: null },
        ...departmentFilter,
      ],
    })
      .select('clientNumber name status createdAt')
      .lean(),
  ]);
  const stageCounts = Object.entries(
    leads.reduce(
      (counts, lead) => ({ ...counts, [lead.stage]: (counts[lead.stage] ?? 0) + 1 }),
      {},
    ),
  ).map(([stage, count]) => ({ stage, count }));
  const pipelineBreakdown = sumByCurrency(leads, 'estimatedValue');
  return {
    type: 'sales',
    title: 'Sales and client growth',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    metrics: {
      new_leads: leads.length,
      converted_leads: leads.filter((lead) => lead.stage === 'won').length,
      new_clients: clients.length,
      pipeline_opportunities: leads.filter((lead) => !['won', 'lost'].includes(lead.stage)).length,
    },
    stageCounts,
    pipelineBreakdown,
    rows: leads.map((lead) => ({
      reference: lead.leadNumber,
      date: lead.createdAt.toISOString().slice(0, 10),
      lead: lead.title,
      company: lead.companyName ?? '',
      source: lead.source,
      stage: lead.stage,
      currency: lead.currency,
      estimated_value: lead.estimatedValue,
    })),
  };
}

async function projectsReport(query, user) {
  const { from, to } = range(query);
  const projects = await Project.find({
    $and: [
      projectScope(user),
      { createdAt: { $gte: from, $lte: to }, archivedAt: null },
      ...(query.department ? [{ department: query.department }] : []),
      ...(query.project ? [{ _id: query.project }] : []),
    ],
  })
    .select(
      'projectNumber name status progress deadline budget currency manager department createdAt',
    )
    .populate('manager', 'firstName lastName')
    .lean();
  const tasks = await Task.find({
    $and: [
      await taskScope(user),
      { project: { $in: projects.map((item) => item._id) }, archivedAt: null },
    ],
  })
    .select('taskNumber title project status priority deadline progress')
    .lean();
  return {
    type: 'projects',
    title: 'Project delivery',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    metrics: {
      projects: projects.length,
      completed_projects: projects.filter((item) => item.status === 'completed').length,
      tasks: tasks.length,
      overdue_tasks: tasks.filter(
        (item) => item.deadline && item.status !== 'approved' && item.deadline < new Date(),
      ).length,
      average_progress: projects.length
        ? Math.round(projects.reduce((sum, item) => sum + item.progress, 0) / projects.length)
        : 0,
    },
    statusCounts: Object.entries(
      projects.reduce(
        (counts, item) => ({ ...counts, [item.status]: (counts[item.status] ?? 0) + 1 }),
        {},
      ),
    ).map(([status, count]) => ({ status, count })),
    rows: projects.map((project) => ({
      reference: project.projectNumber,
      project: project.name,
      status: project.status,
      progress: project.progress,
      deadline: project.deadline?.toISOString().slice(0, 10) ?? '',
      manager: project.manager ? `${project.manager.firstName} ${project.manager.lastName}` : '',
      currency: project.currency,
      budget: project.budget,
    })),
  };
}

async function workforceReport(query, user) {
  const { from, to } = range(query);
  const employees = await User.find({
    $and: [
      reportEmployeeScope(user),
      { archivedAt: null },
      ...(query.department ? [{ department: query.department }] : []),
      ...(query.employee ? [{ _id: query.employee }] : []),
    ],
  })
    .select('firstName lastName employeeId department jobTitle')
    .lean();
  const employeeIds = employees.map((item) => item._id);
  const fromKey = from.toISOString().slice(0, 10);
  const toKey = to.toISOString().slice(0, 10);
  const [attendance, leave] = await Promise.all([
    Attendance.find({
      $and: [
        workforceScope(user),
        { employee: { $in: employeeIds }, workDate: { $gte: fromKey, $lte: toKey } },
      ],
    }).lean(),
    LeaveRequest.find({
      $and: [
        leaveScope(user),
        { employee: { $in: employeeIds }, startDate: { $lte: to }, endDate: { $gte: from } },
      ],
    }).lean(),
  ]);
  return {
    type: 'workforce',
    title: 'Workforce attendance and leave',
    from: fromKey,
    to: toKey,
    metrics: {
      employees: employees.length,
      attendance_records: attendance.length,
      present_days: attendance.filter((item) => ['present', 'late'].includes(item.status)).length,
      late_days: attendance.filter((item) => item.status === 'late').length,
      worked_hours:
        Math.round(attendance.reduce((sum, item) => sum + item.workedMinutes, 0) / 6) / 10,
      overtime_hours:
        Math.round(attendance.reduce((sum, item) => sum + (item.overtimeMinutes ?? 0), 0) / 6) / 10,
      approved_leave_days: leave
        .filter((item) => item.status === 'approved')
        .reduce((sum, item) => sum + item.days, 0),
    },
    rows: employees.map((employee) => {
      const records = attendance.filter(
        (item) => item.employee.toString() === employee._id.toString(),
      );
      return {
        employee_id: employee.employeeId ?? '',
        employee: `${employee.firstName} ${employee.lastName}`,
        job_title: employee.jobTitle ?? '',
        present_days: records.filter((item) => ['present', 'late'].includes(item.status)).length,
        late_days: records.filter((item) => item.status === 'late').length,
        worked_hours:
          Math.round(records.reduce((sum, item) => sum + item.workedMinutes, 0) / 6) / 10,
        overtime_hours:
          Math.round(records.reduce((sum, item) => sum + (item.overtimeMinutes ?? 0), 0) / 6) / 10,
      };
    }),
  };
}

export async function generateReport(type, query, user) {
  const handlers = {
    finance: financeReport,
    sales: salesReport,
    projects: projectsReport,
    workforce: workforceReport,
  };
  return handlers[type](query, user);
}

function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function reportToCsv(report) {
  if (!report.rows.length) return 'No data\r\n';
  const headers = Object.keys(report.rows[0]);
  return [
    headers.map(csvCell).join(','),
    ...report.rows.map((row) => headers.map((header) => csvCell(row[header])).join(',')),
  ].join('\r\n');
}

export const reportInternals = { range, reportToCsv };
