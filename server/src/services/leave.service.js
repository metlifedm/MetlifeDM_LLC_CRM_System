import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { NOTIFICATION_TYPES } from '../constants/communication.constants.js';
import { LEAVE_STATUSES } from '../constants/hr.constants.js';
import { LeaveBalance } from '../models/leave-balance.model.js';
import { LeaveCategory } from '../models/leave-category.model.js';
import { LeaveRequest } from '../models/leave-request.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { canReadLeaveForEmployee, canReviewDepartment, leaveScope } from './hr-access.service.js';
import { hasPermission } from './permission.service.js';
import { nextSequence } from './sequence.service.js';
import { createNotifications } from './notification.service.js';
import { resolveSchedule } from './attendance.service.js';

const leavePopulate = [
  { path: 'employee', select: 'firstName lastName employeeId department jobTitle' },
  { path: 'department', select: 'name code' },
  { path: 'category', select: 'name code paid annualAllowance' },
  { path: 'reviewedBy', select: 'firstName lastName employeeId' },
];
const balancePopulate = [
  { path: 'employee', select: 'firstName lastName employeeId department' },
  { path: 'category', select: 'name code paid annualAllowance' },
];

function toDate(key) {
  return new Date(`${key}T00:00:00.000Z`);
}

function dateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function pagination(query, total) {
  return {
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

function calculateLeaveDays(startDate, endDate, workingDays) {
  let total = 0;
  for (
    let cursor = new Date(startDate);
    cursor <= endDate;
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    if (workingDays.includes(cursor.getUTCDay())) total += 1;
  }
  return total;
}

async function getEmployee(id) {
  const employee = await User.findOne({ _id: id, archivedAt: null });
  if (!employee)
    throw new AppError('Employee was not found', { statusCode: 404, code: 'EMPLOYEE_NOT_FOUND' });
  return employee;
}

async function ensureBalance(employee, category, year, session) {
  return LeaveBalance.findOneAndUpdate(
    { employee, category: category._id, year },
    {
      $setOnInsert: {
        employee,
        category: category._id,
        year,
        entitlement: category.annualAllowance,
      },
    },
    { upsert: true, new: true, session, setDefaultsOnInsert: true },
  );
}

export async function listLeaveCategories(user) {
  const filter = hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE)
    ? { archivedAt: null }
    : { archivedAt: null, active: true };
  return LeaveCategory.find(filter).sort({ name: 1 });
}

export async function createLeaveCategory(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE))
    throw new AppError('Only HR administrators can configure leave categories', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const category = await LeaveCategory.create({ ...input, createdBy: user._id });
  await recordAuditEvent({
    actor: user._id,
    action: 'leave_category.created',
    targetType: 'LeaveCategory',
    targetId: category._id,
    ...context,
  });
  return category;
}

export async function updateLeaveCategory(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE))
    throw new AppError('Only HR administrators can configure leave categories', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const category = await LeaveCategory.findOne({ _id: id, archivedAt: null });
  if (!category)
    throw new AppError('Leave category was not found', {
      statusCode: 404,
      code: 'LEAVE_CATEGORY_NOT_FOUND',
    });
  Object.assign(category, input);
  await category.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'leave_category.updated',
    targetType: 'LeaveCategory',
    targetId: category._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  return category;
}

export async function listLeaveRequests(query, user) {
  const filters = [leaveScope(user)];
  if (query.employee) filters.push({ employee: query.employee });
  if (query.department) filters.push({ department: query.department });
  if (query.category) filters.push({ category: query.category });
  if (query.status) filters.push({ status: query.status });
  if (query.year)
    filters.push({
      startDate: {
        $gte: new Date(`${query.year}-01-01T00:00:00.000Z`),
        $lt: new Date(`${query.year + 1}-01-01T00:00:00.000Z`),
      },
    });
  const filter = { $and: filters };
  const [requests, total] = await Promise.all([
    LeaveRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(leavePopulate),
    LeaveRequest.countDocuments(filter),
  ]);
  return { requests, pagination: pagination(query, total) };
}

export async function listLeaveBalances(query, user) {
  const employeeId = query.employee ?? user._id.toString();
  const employee = await getEmployee(employeeId);
  if (!canReadLeaveForEmployee(user, employee))
    throw new AppError('You cannot view this employee leave balance', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  const [categories, existing] = await Promise.all([
    LeaveCategory.find({ archivedAt: null, active: true }).sort({ name: 1 }).lean(),
    LeaveBalance.find({ employee: employeeId, year: query.year }).populate(balancePopulate).lean({
      virtuals: true,
    }),
  ]);
  const byCategory = new Map(existing.map((item) => [item.category._id.toString(), item]));
  return categories.map((category) => {
    const balance = byCategory.get(category._id.toString());
    const entitlement = balance?.entitlement ?? category.annualAllowance;
    const carriedForward = balance?.carriedForward ?? 0;
    const adjustment = balance?.adjustment ?? 0;
    const used = balance?.used ?? 0;
    return {
      id: balance?._id,
      employee: {
        _id: employee._id,
        firstName: employee.firstName,
        lastName: employee.lastName,
        employeeId: employee.employeeId,
      },
      category,
      year: query.year,
      entitlement,
      carriedForward,
      adjustment,
      used,
      available: entitlement + carriedForward + adjustment - used,
    };
  });
}

export async function createLeaveRequest(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEAVE_REQUEST_SELF))
    throw new AppError('You cannot request leave', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const employee = await getEmployee(user._id);
  const category = await LeaveCategory.findOne({
    _id: input.category,
    active: true,
    archivedAt: null,
  });
  if (!category)
    throw new AppError('Leave category was not found', {
      statusCode: 422,
      code: 'LEAVE_CATEGORY_NOT_FOUND',
    });
  const startDate = toDate(input.startDate);
  const endDate = toDate(input.endDate);
  if (endDate < startDate)
    throw new AppError('Leave end date cannot be before the start date', {
      statusCode: 422,
      code: 'INVALID_LEAVE_RANGE',
    });
  if (startDate.getUTCFullYear() !== endDate.getUTCFullYear())
    throw new AppError('A leave request must be contained within one calendar year', {
      statusCode: 422,
      code: 'LEAVE_YEAR_BOUNDARY',
    });
  const today = toDate(new Date().toISOString().slice(0, 10));
  const noticeDays = Math.floor((startDate.getTime() - today.getTime()) / 86_400_000);
  if (noticeDays < category.minimumNoticeDays)
    throw new AppError(`This category requires ${category.minimumNoticeDays} days of notice`, {
      statusCode: 422,
      code: 'LEAVE_NOTICE_REQUIRED',
    });
  const schedule = await resolveSchedule(employee);
  const days = calculateLeaveDays(startDate, endDate, schedule.workingDays);
  if (!days)
    throw new AppError('The selected range has no scheduled working days', {
      statusCode: 422,
      code: 'NO_WORKING_DAYS',
    });
  if (days > category.maximumConsecutiveDays)
    throw new AppError(`This category allows at most ${category.maximumConsecutiveDays} days`, {
      statusCode: 422,
      code: 'LEAVE_DURATION_EXCEEDED',
    });
  const overlap = await LeaveRequest.exists({
    employee: user._id,
    status: { $in: [LEAVE_STATUSES.PENDING, LEAVE_STATUSES.APPROVED] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  });
  if (overlap)
    throw new AppError('Another active leave request overlaps this date range', {
      statusCode: 409,
      code: 'LEAVE_OVERLAP',
    });
  const request = await LeaveRequest.create({
    ...input,
    requestNumber: await nextSequence('leaveRequest', 'LVE'),
    employee: user._id,
    department: employee.department,
    startDate,
    endDate,
    days,
  });
  await recordAuditEvent({
    actor: user._id,
    action: 'leave.requested',
    targetType: 'LeaveRequest',
    targetId: request._id,
    metadata: { days, startDate: input.startDate, endDate: input.endDate },
    ...context,
  });
  const reviewers = await User.find({
    archivedAt: null,
    $or: [
      { role: USER_ROLES.CEO },
      {
        role: USER_ROLES.SUPERVISOR,
        $or: [{ department: employee.department }, { authorizedDepartments: employee.department }],
      },
    ],
  }).distinct('_id');
  await createNotifications({
    recipients: reviewers.filter((reviewer) => reviewer.toString() !== user._id.toString()),
    type: NOTIFICATION_TYPES.LEAVE,
    title: `Leave request from ${user.fullName}`,
    body: `${days} day(s), ${input.startDate} to ${input.endDate}`,
    link: '/leave',
    entityType: 'LeaveRequest',
    entityId: request._id,
  });
  return request.populate(leavePopulate);
}

export async function reviewLeaveRequest(id, input, user, context) {
  const initial = await LeaveRequest.findById(id);
  if (!initial)
    throw new AppError('Leave request was not found', {
      statusCode: 404,
      code: 'LEAVE_REQUEST_NOT_FOUND',
    });
  if (!canReviewDepartment(user, initial.department))
    throw new AppError('You cannot review this leave request', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (initial.employee.toString() === user._id.toString())
    throw new AppError('You cannot review your own leave request', {
      statusCode: 403,
      code: 'SELF_REVIEW_DENIED',
    });
  const session = await mongoose.startSession();
  let request;
  try {
    await session.withTransaction(async () => {
      request = await LeaveRequest.findOne({
        _id: id,
        status: LEAVE_STATUSES.PENDING,
      }).session(session);
      if (!request)
        throw new AppError('Only pending requests can be reviewed', {
          statusCode: 409,
          code: 'LEAVE_ALREADY_REVIEWED',
        });
      if (input.decision === LEAVE_STATUSES.APPROVED) {
        const category = await LeaveCategory.findById(request.category).session(session);
        const balance = await ensureBalance(
          request.employee,
          category,
          request.startDate.getUTCFullYear(),
          session,
        );
        const reserved = await LeaveBalance.findOneAndUpdate(
          {
            _id: balance._id,
            $expr: {
              $lte: [
                { $add: ['$used', request.days] },
                { $add: ['$entitlement', '$carriedForward', '$adjustment'] },
              ],
            },
          },
          { $inc: { used: request.days } },
          { new: true, session },
        );
        if (!reserved)
          throw new AppError('Insufficient leave balance for this request', {
            statusCode: 409,
            code: 'INSUFFICIENT_LEAVE_BALANCE',
          });
      }
      request.status = input.decision;
      request.reviewedBy = user._id;
      request.reviewedAt = new Date();
      request.reviewNote = input.note;
      await request.save({ session });
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: `leave.${input.decision}`,
    targetType: 'LeaveRequest',
    targetId: request._id,
    metadata: { days: request.days },
    ...context,
  });
  await createNotifications({
    recipients: [request.employee],
    type: NOTIFICATION_TYPES.LEAVE,
    title: `Leave request ${input.decision}`,
    body: input.note || `Your ${request.days}-day leave request was ${input.decision}.`,
    link: '/leave',
    entityType: 'LeaveRequest',
    entityId: request._id,
  });
  return request.populate(leavePopulate);
}

export async function cancelLeaveRequest(id, reason, user, context) {
  const initial = await LeaveRequest.findById(id);
  if (!initial)
    throw new AppError('Leave request was not found', {
      statusCode: 404,
      code: 'LEAVE_REQUEST_NOT_FOUND',
    });
  const own = initial.employee.toString() === user._id.toString();
  const manager = canReviewDepartment(user, initial.department);
  if ((!own && !manager) || (initial.status === LEAVE_STATUSES.APPROVED && !manager))
    throw new AppError('You cannot cancel this leave request', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (![LEAVE_STATUSES.PENDING, LEAVE_STATUSES.APPROVED].includes(initial.status))
    throw new AppError('This leave request cannot be cancelled', {
      statusCode: 409,
      code: 'LEAVE_CANNOT_CANCEL',
    });
  const session = await mongoose.startSession();
  let request;
  try {
    await session.withTransaction(async () => {
      request = await LeaveRequest.findOne({
        _id: id,
        status: initial.status,
      }).session(session);
      if (!request)
        throw new AppError('Leave request changed before cancellation', {
          statusCode: 409,
          code: 'LEAVE_STATE_CHANGED',
        });
      if (request.status === LEAVE_STATUSES.APPROVED) {
        const balance = await LeaveBalance.findOneAndUpdate(
          {
            employee: request.employee,
            category: request.category,
            year: request.startDate.getUTCFullYear(),
            used: { $gte: request.days },
          },
          { $inc: { used: -request.days } },
          { new: true, session },
        );
        if (!balance)
          throw new AppError('Leave balance could not be restored', {
            statusCode: 409,
            code: 'LEAVE_BALANCE_CONFLICT',
          });
      }
      request.status = LEAVE_STATUSES.CANCELLED;
      request.cancelledAt = new Date();
      request.cancelledBy = user._id;
      request.cancellationReason = reason;
      await request.save({ session });
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'leave.cancelled',
    targetType: 'LeaveRequest',
    targetId: request._id,
    ...context,
  });
  return request.populate(leavePopulate);
}

export async function adjustLeaveBalance(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.LEAVE_BALANCE_ADJUST))
    throw new AppError('You cannot adjust leave balances', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  await getEmployee(input.employee);
  const category = await LeaveCategory.findOne({ _id: input.category, archivedAt: null });
  if (!category)
    throw new AppError('Leave category was not found', {
      statusCode: 404,
      code: 'LEAVE_CATEGORY_NOT_FOUND',
    });
  const balance = await ensureBalance(input.employee, category, input.year);
  balance.adjustment = input.adjustment;
  balance.lastAdjustedBy = user._id;
  balance.lastAdjustmentReason = input.reason;
  if (balance.entitlement + balance.carriedForward + balance.adjustment < balance.used)
    throw new AppError('Adjustment cannot reduce available entitlement below leave already used', {
      statusCode: 422,
      code: 'INVALID_BALANCE_ADJUSTMENT',
    });
  await balance.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'leave_balance.adjusted',
    targetType: 'LeaveBalance',
    targetId: balance._id,
    metadata: { adjustment: input.adjustment, reason: input.reason },
    ...context,
  });
  return balance.populate(balancePopulate);
}

export const leaveDateKey = dateKey;
