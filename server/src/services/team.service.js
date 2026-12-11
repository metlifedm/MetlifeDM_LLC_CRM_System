import { PERMISSIONS } from '../constants/auth.constants.js';
import { Department } from '../models/department.model.js';
import { EmployeeHistory } from '../models/employee-history.model.js';
import { Team } from '../models/team.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import {
  assignedDepartmentIds,
  canManageTeam,
  teamScopeFilter,
} from './organization-access.service.js';
import { hasPermission } from './permission.service.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateTeamReferences(input) {
  if (input.department && !(await Department.exists({ _id: input.department, archivedAt: null }))) {
    throw new AppError('Department was not found', {
      statusCode: 422,
      code: 'DEPARTMENT_NOT_FOUND',
    });
  }
  if (
    input.supervisor &&
    !(await User.exists({
      _id: input.supervisor,
      archivedAt: null,
      role: { $in: ['ceo', 'supervisor'] },
      ...(input.department && { $or: [{ department: input.department }, { role: 'ceo' }] }),
    }))
  ) {
    throw new AppError('Team supervisor was not found', {
      statusCode: 422,
      code: 'SUPERVISOR_NOT_FOUND',
    });
  }
}

async function withMemberCounts(teams) {
  return Promise.all(
    teams.map(async (team) => ({
      ...team,
      memberCount: await User.countDocuments({ teams: team._id, archivedAt: null }),
    })),
  );
}

export async function listTeams(query, actor) {
  const filters = [teamScopeFilter(actor), { archivedAt: null }];
  if (query.department) filters.push({ department: query.department });
  if (query.status) filters.push({ status: query.status });
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), 'i');
    filters.push({ $or: [{ name: expression }, { code: expression }] });
  }
  const teams = await Team.find({ $and: filters })
    .sort({ name: 1 })
    .populate('department', 'name code')
    .populate('supervisor', 'firstName lastName employeeId email')
    .lean();
  return withMemberCounts(teams);
}

export async function getTeam(teamId, actor) {
  const team = await Team.findOne({
    $and: [{ _id: teamId, archivedAt: null }, teamScopeFilter(actor)],
  })
    .populate('department', 'name code')
    .populate('supervisor', 'firstName lastName employeeId email')
    .lean();
  if (!team) throw new AppError('Team was not found', { statusCode: 404, code: 'TEAM_NOT_FOUND' });
  const members = await User.find({ teams: teamId, archivedAt: null })
    .select('firstName lastName employeeId email jobTitle employmentStatus primaryTeam')
    .sort({ firstName: 1 })
    .lean();
  return { ...team, memberCount: members.length, members };
}

export async function createTeam(input, actor, context) {
  if (!hasPermission(actor, PERMISSIONS.TEAMS_CREATE))
    throw new AppError('You do not have permission to create teams', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  if (
    !hasPermission(actor, PERMISSIONS.TEAMS_UPDATE_ANY) &&
    !assignedDepartmentIds(actor).includes(input.department)
  ) {
    throw new AppError('You cannot create a team outside your departments', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  }
  await validateTeamReferences(input);
  try {
    const team = await Team.create({ ...input, createdBy: actor._id });
    await recordAuditEvent({
      actor: actor._id,
      action: 'team.created',
      targetType: 'Team',
      targetId: team._id,
      metadata: { department: input.department, code: team.code },
      ...context,
    });
    return team.populate([
      { path: 'department', select: 'name code' },
      { path: 'supervisor', select: 'firstName lastName employeeId email' },
    ]);
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Team code is already in use', {
        statusCode: 409,
        code: 'TEAM_ALREADY_EXISTS',
      });
    throw error;
  }
}

export async function updateTeam(teamId, input, actor, context) {
  const team = await Team.findOne({ _id: teamId, archivedAt: null });
  if (!team) throw new AppError('Team was not found', { statusCode: 404, code: 'TEAM_NOT_FOUND' });
  if (!canManageTeam(actor, team))
    throw new AppError('You do not have permission to update this team', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  if (input.department && !hasPermission(actor, PERMISSIONS.TEAMS_UPDATE_ANY))
    throw new AppError('Only the CEO can move teams between departments', {
      statusCode: 403,
      code: 'FIELD_UPDATE_DENIED',
    });
  await validateTeamReferences({ ...input, department: input.department ?? team.department });
  if (input.department && String(input.department) !== String(team.department)) {
    const memberCount = await User.countDocuments({ teams: team._id, archivedAt: null });
    if (memberCount) {
      throw new AppError('Remove all members before moving this team to another department', {
        statusCode: 409,
        code: 'TEAM_NOT_EMPTY',
      });
    }
  }
  Object.assign(team, input);
  try {
    await team.save();
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('Team code is already in use', {
        statusCode: 409,
        code: 'TEAM_ALREADY_EXISTS',
      });
    throw error;
  }
  await recordAuditEvent({
    actor: actor._id,
    action: 'team.updated',
    targetType: 'Team',
    targetId: team._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  return team.populate([
    { path: 'department', select: 'name code' },
    { path: 'supervisor', select: 'firstName lastName employeeId email' },
  ]);
}

export async function archiveTeam(teamId, actor, context) {
  const team = await Team.findOne({ _id: teamId, archivedAt: null });
  if (!team) throw new AppError('Team was not found', { statusCode: 404, code: 'TEAM_NOT_FOUND' });
  if (!hasPermission(actor, PERMISSIONS.TEAMS_ARCHIVE) && !canManageTeam(actor, team))
    throw new AppError('You do not have permission to archive this team', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  team.archivedAt = new Date();
  team.archivedBy = actor._id;
  team.status = 'inactive';
  await team.save();
  await User.updateMany({ teams: team._id }, { $pull: { teams: team._id } });
  await User.updateMany({ primaryTeam: team._id }, { $unset: { primaryTeam: '' } });
  await recordAuditEvent({
    actor: actor._id,
    action: 'team.archived',
    targetType: 'Team',
    targetId: team._id,
    ...context,
  });
}

export async function addTeamMembers(teamId, input, actor, context) {
  const team = await Team.findOne({ _id: teamId, archivedAt: null });
  if (!team) throw new AppError('Team was not found', { statusCode: 404, code: 'TEAM_NOT_FOUND' });
  if (!canManageTeam(actor, team))
    throw new AppError('You do not have permission to manage this team', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  const employees = await User.find({
    _id: { $in: input.employeeIds },
    department: team.department,
    archivedAt: null,
  }).select('_id');
  if (employees.length !== new Set(input.employeeIds).size)
    throw new AppError('Every team member must belong to the team department', {
      statusCode: 422,
      code: 'INVALID_TEAM_MEMBERS',
    });
  const update = { $addToSet: { teams: team._id } };
  if (input.setPrimary) update.$set = { primaryTeam: team._id };
  await User.updateMany({ _id: { $in: input.employeeIds } }, update);
  await EmployeeHistory.insertMany(
    input.employeeIds.map((employeeId) => ({
      employee: employeeId,
      action: 'team.assigned',
      changedBy: actor._id,
      changes: { team: team._id, primary: input.setPrimary },
    })),
  );
  await recordAuditEvent({
    actor: actor._id,
    action: 'team.members.added',
    targetType: 'Team',
    targetId: team._id,
    metadata: { employeeIds: input.employeeIds },
    ...context,
  });
}

export async function removeTeamMember(teamId, employeeId, actor, context) {
  const team = await Team.findOne({ _id: teamId, archivedAt: null });
  if (!team) throw new AppError('Team was not found', { statusCode: 404, code: 'TEAM_NOT_FOUND' });
  if (!canManageTeam(actor, team))
    throw new AppError('You do not have permission to manage this team', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  const result = await User.updateOne(
    { _id: employeeId, teams: team._id },
    { $pull: { teams: team._id } },
  );
  await User.updateOne({ _id: employeeId, primaryTeam: team._id }, { $unset: { primaryTeam: '' } });
  if (!result.matchedCount)
    throw new AppError('Employee is not a member of this team', {
      statusCode: 404,
      code: 'TEAM_MEMBER_NOT_FOUND',
    });
  await EmployeeHistory.create({
    employee: employeeId,
    action: 'team.removed',
    changedBy: actor._id,
    changes: { team: team._id },
  });
  await recordAuditEvent({
    actor: actor._id,
    action: 'team.member.removed',
    targetType: 'Team',
    targetId: team._id,
    metadata: { employeeId },
    ...context,
  });
}
