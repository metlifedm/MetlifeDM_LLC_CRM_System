import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { Counter } from '../models/counter.model.js';
import { Department } from '../models/department.model.js';
import { Designation } from '../models/designation.model.js';
import { EmployeeHistory } from '../models/employee-history.model.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { Team } from '../models/team.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { toPublicUser } from './auth.service.js';
import { canUpdateEmployee, employeeScopeFilter, idOf } from './organization-access.service.js';
import { hashPassword } from './password.service.js';
import { hasPermission } from './permission.service.js';

const employeePopulate = [
  { path: 'department', select: 'name code status' },
  { path: 'designation', select: 'name code level' },
  { path: 'primaryTeam', select: 'name code' },
  { path: 'teams', select: 'name code' },
  { path: 'manager', select: 'firstName lastName employeeId email' },
];

const selfEditableFields = new Set([
  'phone',
  'personalEmail',
  'skills',
  'address',
  'emergencyContact',
]);
const departmentEditableFields = new Set([
  ...selfEditableFields,
  'jobTitle',
  'designation',
  'manager',
  'primaryTeam',
  'teams',
  'workLocation',
  'employmentStatus',
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function nextEmployeeId() {
  const counter = await Counter.findByIdAndUpdate(
    'employee',
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return `MDM-${String(counter.sequence).padStart(5, '0')}`;
}

async function validateAssignments(input, existingDepartment) {
  const departmentId = input.department ?? existingDepartment;
  if (input.department && !(await Department.exists({ _id: input.department, archivedAt: null }))) {
    throw new AppError('Department was not found', {
      statusCode: 422,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  }

  if (input.designation) {
    const validDesignation = await Designation.exists({
      _id: input.designation,
      department: departmentId,
      archivedAt: null,
    });
    if (!validDesignation) {
      throw new AppError('Designation does not belong to the selected department', {
        statusCode: 422,
        code: 'INVALID_DESIGNATION',
      });
    }
  }

  const teamIds = [...new Set([...(input.teams ?? []), input.primaryTeam].filter(Boolean))];
  if (teamIds.length) {
    const matchingTeams = await Team.countDocuments({
      _id: { $in: teamIds },
      department: departmentId,
      archivedAt: null,
    });
    if (matchingTeams !== teamIds.length) {
      throw new AppError('One or more teams do not belong to the selected department', {
        statusCode: 422,
        code: 'INVALID_TEAM_ASSIGNMENT',
      });
    }
  }

  if (input.manager && !(await User.exists({ _id: input.manager, archivedAt: null }))) {
    throw new AppError('Reporting manager was not found', {
      statusCode: 422,
      code: 'MANAGER_NOT_FOUND',
    });
  }
}

function filterUpdateForScope(input, scope) {
  if (scope === 'any') return input;
  const allowlist = scope === 'self' ? selfEditableFields : departmentEditableFields;
  return Object.fromEntries(Object.entries(input).filter(([key]) => allowlist.has(key)));
}

export async function listEmployees(query, actor) {
  const filters = [employeeScopeFilter(actor), { archivedAt: null }];
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), 'i');
    filters.push({
      $or: [
        { firstName: expression },
        { lastName: expression },
        { email: expression },
        { employeeId: expression },
        { jobTitle: expression },
      ],
    });
  }
  if (query.department) filters.push({ department: query.department });
  if (query.team) filters.push({ teams: query.team });
  if (query.role) filters.push({ role: query.role });
  if (query.employmentStatus) filters.push({ employmentStatus: query.employmentStatus });

  const filter = { $and: filters };
  const skip = (query.page - 1) * query.limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ firstName: 1, lastName: 1 })
      .skip(skip)
      .limit(query.limit)
      .populate(employeePopulate),
    User.countDocuments(filter),
  ]);

  return {
    employees: users.map(toPublicUser),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getEmployee(employeeId, actor) {
  const employee = await User.findOne({
    $and: [{ _id: employeeId, archivedAt: null }, employeeScopeFilter(actor)],
  }).populate(employeePopulate);
  if (!employee) {
    throw new AppError('Employee was not found', { statusCode: 404, code: 'EMPLOYEE_NOT_FOUND' });
  }
  return employee;
}

export async function createEmployee(input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.EMPLOYEES_CREATE)) {
    throw new AppError('You do not have permission to create employees', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  }
  await validateAssignments(input);

  const employeeId = input.employeeId || (await nextEmployeeId());
  try {
    const employee = await User.create({
      ...input,
      employeeId,
      email: input.email.toLowerCase(),
      passwordHash: await hashPassword(input.temporaryPassword),
      temporaryPassword: undefined,
      mustChangePassword: true,
      createdBy: actor._id,
    });
    await EmployeeHistory.create({
      employee: employee._id,
      action: 'employee.created',
      changedBy: actor._id,
      changes: { employeeId, role: employee.role, department: employee.department },
    });
    await recordAuditEvent({
      actor: actor._id,
      action: 'employee.created',
      targetType: 'User',
      targetId: employee._id,
      metadata: { employeeId, role: employee.role },
      ...context,
    });
    await employee.populate(employeePopulate);
    return toPublicUser(employee);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An employee with that email or employee ID already exists', {
        statusCode: 409,
        code: 'EMPLOYEE_ALREADY_EXISTS',
      });
    }
    throw error;
  }
}

export async function updateEmployee(employeeId, input, actor, context) {
  const employee = await User.findOne({ _id: employeeId, archivedAt: null }).select('+authVersion');
  if (!employee) {
    throw new AppError('Employee was not found', { statusCode: 404, code: 'EMPLOYEE_NOT_FOUND' });
  }
  const scope = canUpdateEmployee(actor, employee);
  if (!scope) {
    throw new AppError('You do not have permission to update this employee', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  }
  const update = filterUpdateForScope(input, scope);
  if (!Object.keys(update).length) {
    throw new AppError('No permitted fields were provided', {
      statusCode: 403,
      code: 'FIELD_UPDATE_DENIED',
    });
  }
  if (employee.role === USER_ROLES.CEO && Object.hasOwn(update, 'role')) {
    throw new AppError('CEO roles must be managed through the protected role-management endpoint', {
      statusCode: 409,
      code: 'CEO_ROLE_CHANGE_DENIED',
    });
  }
  if (update.department && idOf(update.department) !== idOf(employee.department)) {
    if (!Object.hasOwn(update, 'designation')) update.designation = undefined;
    if (!Object.hasOwn(update, 'teams')) update.teams = [];
    if (!Object.hasOwn(update, 'primaryTeam')) update.primaryTeam = undefined;
  }
  await validateAssignments(update, update.department ?? employee.department);
  if (update.primaryTeam)
    update.teams = [
      ...new Set([...(update.teams ?? employee.teams.map(idOf)), update.primaryTeam]),
    ];

  const changes = {};
  for (const [key, value] of Object.entries(update)) {
    const previous = employee[key];
    if (JSON.stringify(previous) !== JSON.stringify(value)) {
      changes[key] = { previous, current: value };
      employee[key] = value;
    }
  }
  if (!Object.keys(changes).length) return toPublicUser(await employee.populate(employeePopulate));

  const invalidateSessions = Boolean(changes.role || changes.status);
  if (invalidateSessions) employee.authVersion += 1;

  try {
    await employee.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Email or employee ID is already in use', {
        statusCode: 409,
        code: 'EMPLOYEE_ALREADY_EXISTS',
      });
    }
    throw error;
  }
  await EmployeeHistory.create({
    employee: employee._id,
    action: 'employee.updated',
    changedBy: actor._id,
    changes,
  });
  if (invalidateSessions) {
    await RefreshSession.updateMany(
      { user: employee._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'admin' } },
    );
  }
  await recordAuditEvent({
    actor: actor._id,
    action: 'employee.updated',
    targetType: 'User',
    targetId: employee._id,
    metadata: { fields: Object.keys(changes) },
    ...context,
  });
  await employee.populate(employeePopulate);
  return toPublicUser(employee);
}

export async function archiveEmployee(employeeId, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.EMPLOYEES_ARCHIVE)) {
    throw new AppError('You do not have permission to archive employees', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  }
  if (idOf(actor) === employeeId) {
    throw new AppError('You cannot archive your own account', {
      statusCode: 400,
      code: 'SELF_ARCHIVE_DENIED',
    });
  }
  const employee = await User.findOne({ _id: employeeId, archivedAt: null }).select('+authVersion');
  if (!employee)
    throw new AppError('Employee was not found', { statusCode: 404, code: 'EMPLOYEE_NOT_FOUND' });
  if (employee.role === USER_ROLES.CEO) {
    throw new AppError('CEO accounts cannot be archived through employee management', {
      statusCode: 409,
      code: 'CEO_ARCHIVE_DENIED',
    });
  }
  employee.archivedAt = new Date();
  employee.status = 'disabled';
  employee.authVersion += 1;
  await employee.save();
  await RefreshSession.updateMany(
    { user: employee._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'admin' } },
  );
  await EmployeeHistory.create({
    employee: employee._id,
    action: 'employee.archived',
    changedBy: actor._id,
    changes: { archivedAt: employee.archivedAt },
  });
  await recordAuditEvent({
    actor: actor._id,
    action: 'employee.archived',
    targetType: 'User',
    targetId: employee._id,
    ...context,
  });
}

export async function getEmployeeHistory(employeeId, actor) {
  await getEmployee(employeeId, actor);
  return EmployeeHistory.find({ employee: employeeId })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('changedBy', 'firstName lastName role')
    .lean();
}
