import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { Department } from '../models/department.model.js';
import { Designation } from '../models/designation.model.js';
import { Team } from '../models/team.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { departmentScopeFilter } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateManager(managerId) {
  if (!managerId) return;
  const manager = await User.findOne({
    _id: managerId,
    archivedAt: null,
    role: { $in: [USER_ROLES.CEO, USER_ROLES.SUPERVISOR] },
  });
  if (!manager) {
    throw new AppError('Department manager must be an active CEO or supervisor', {
      statusCode: 422,
      code: 'INVALID_DEPARTMENT_MANAGER',
    });
  }
}

async function withCounts(departments) {
  return Promise.all(
    departments.map(async (department) => {
      const [employeeCount, teamCount, designationCount] = await Promise.all([
        User.countDocuments({ department: department._id, archivedAt: null }),
        Team.countDocuments({ department: department._id, archivedAt: null }),
        Designation.countDocuments({ department: department._id, archivedAt: null }),
      ]);
      return { ...department, employeeCount, teamCount, designationCount };
    }),
  );
}

export async function listDepartments(query, actor) {
  const filters = [departmentScopeFilter(actor), { archivedAt: null }];
  if (query.status) filters.push({ status: query.status });
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), 'i');
    filters.push({ $or: [{ name: expression }, { code: expression }] });
  }
  const departments = await Department.find({ $and: filters })
    .sort({ name: 1 })
    .populate('manager', 'firstName lastName employeeId email')
    .lean();
  return withCounts(departments);
}

export async function getDepartment(departmentId, actor) {
  const department = await Department.findOne({
    $and: [{ _id: departmentId, archivedAt: null }, departmentScopeFilter(actor)],
  }).populate('manager', 'firstName lastName employeeId email');
  if (!department)
    throw new AppError('Department was not found', {
      statusCode: 404,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  const [result] = await withCounts([department.toObject()]);
  return result;
}

export async function createDepartment(input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.DEPARTMENTS_CREATE)) {
    throw new AppError('You do not have permission to create departments', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  }
  await validateManager(input.manager);
  try {
    const department = await Department.create({ ...input, createdBy: actor._id });
    if (input.manager)
      await User.updateOne(
        { _id: input.manager },
        { $addToSet: { authorizedDepartments: department._id } },
      );
    await recordAuditEvent({
      actor: actor._id,
      action: 'department.created',
      targetType: 'Department',
      targetId: department._id,
      metadata: { code: department.code },
      ...context,
    });
    return department.populate('manager', 'firstName lastName employeeId email');
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Department code is already in use', {
        statusCode: 409,
        code: 'DEPARTMENT_ALREADY_EXISTS',
      });
    throw error;
  }
}

export async function updateDepartment(departmentId, input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.DEPARTMENTS_UPDATE)) {
    throw new AppError('You do not have permission to update departments', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  }
  await validateManager(input.manager);
  const department = await Department.findOne({ _id: departmentId, archivedAt: null });
  if (!department)
    throw new AppError('Department was not found', {
      statusCode: 404,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  const previousManager = department.manager?.toString();
  const changedFields = [];
  for (const [key, value] of Object.entries(input)) {
    if (String(department[key] ?? '') !== String(value ?? '')) changedFields.push(key);
    department[key] = value;
  }
  try {
    await department.save();
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Department code is already in use', {
        statusCode: 409,
        code: 'DEPARTMENT_ALREADY_EXISTS',
      });
    throw error;
  }
  if (input.manager)
    await User.updateOne(
      { _id: input.manager },
      { $addToSet: { authorizedDepartments: department._id } },
    );
  if (
    Object.hasOwn(input, 'manager') &&
    previousManager &&
    previousManager !== String(input.manager ?? '')
  ) {
    await User.updateOne(
      { _id: previousManager },
      { $pull: { authorizedDepartments: department._id } },
    );
  }
  await recordAuditEvent({
    actor: actor._id,
    action: 'department.updated',
    targetType: 'Department',
    targetId: department._id,
    metadata: { fields: changedFields },
    ...context,
  });
  return department.populate('manager', 'firstName lastName employeeId email');
}

export async function archiveDepartment(departmentId, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.DEPARTMENTS_ARCHIVE))
    throw new AppError('You do not have permission to archive departments', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const department = await Department.findOne({ _id: departmentId, archivedAt: null });
  if (!department)
    throw new AppError('Department was not found', {
      statusCode: 404,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  const employeeCount = await User.countDocuments({ department: department._id, archivedAt: null });
  if (employeeCount)
    throw new AppError('Move all employees before archiving this department', {
      statusCode: 409,
      code: 'DEPARTMENT_NOT_EMPTY',
    });
  department.archivedAt = new Date();
  department.archivedBy = actor._id;
  department.status = 'inactive';
  await department.save();
  await Team.updateMany(
    { department: department._id, archivedAt: null },
    { $set: { archivedAt: new Date(), archivedBy: actor._id, status: 'inactive' } },
  );
  await Designation.updateMany(
    { department: department._id, archivedAt: null },
    { $set: { archivedAt: new Date(), status: 'inactive' } },
  );
  await recordAuditEvent({
    actor: actor._id,
    action: 'department.archived',
    targetType: 'Department',
    targetId: department._id,
    ...context,
  });
}

export async function listDesignations(departmentId, actor) {
  await getDepartment(departmentId, actor);
  return Designation.find({ department: departmentId, archivedAt: null })
    .sort({ level: 1, name: 1 })
    .lean();
}

export async function createDesignation(departmentId, input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.DEPARTMENTS_UPDATE))
    throw new AppError('You do not have permission to create designations', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  if (!(await Department.exists({ _id: departmentId, archivedAt: null })))
    throw new AppError('Department was not found', {
      statusCode: 404,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  try {
    const designation = await Designation.create({
      ...input,
      department: departmentId,
      createdBy: actor._id,
    });
    await recordAuditEvent({
      actor: actor._id,
      action: 'designation.created',
      targetType: 'Designation',
      targetId: designation._id,
      metadata: { departmentId },
      ...context,
    });
    return designation;
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Designation code already exists in this department', {
        statusCode: 409,
        code: 'DESIGNATION_ALREADY_EXISTS',
      });
    throw error;
  }
}

export async function updateDesignation(designationId, input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.DEPARTMENTS_UPDATE))
    throw new AppError('You do not have permission to update designations', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const designation = await Designation.findOne({ _id: designationId, archivedAt: null });
  if (!designation)
    throw new AppError('Designation was not found', {
      statusCode: 404,
      code: 'DESIGNATION_NOT_FOUND',
    });
  Object.assign(designation, input);
  try {
    await designation.save();
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Designation code already exists in this department', {
        statusCode: 409,
        code: 'DESIGNATION_ALREADY_EXISTS',
      });
    throw error;
  }
  await recordAuditEvent({
    actor: actor._id,
    action: 'designation.updated',
    targetType: 'Designation',
    targetId: designation._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  return designation;
}
