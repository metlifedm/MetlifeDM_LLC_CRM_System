import { USER_ROLES } from '../constants/auth.constants.js';
import { Project } from '../models/project.model.js';
import { assignedDepartmentIds, idOf } from './organization-access.service.js';

export function leadScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  if (user.role === USER_ROLES.SUPERVISOR)
    return {
      $or: [{ assignedTo: user._id }, { department: { $in: assignedDepartmentIds(user) } }],
    };
  return { assignedTo: user._id };
}

export function clientScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  if (user.role === USER_ROLES.SUPERVISOR)
    return {
      $or: [{ accountManager: user._id }, { department: { $in: assignedDepartmentIds(user) } }],
    };
  return { accountManager: user._id };
}

export function projectScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  const teamIds = [...new Set([...(user.teams ?? []), user.primaryTeam].filter(Boolean).map(idOf))];
  const personal = [{ manager: user._id }, { members: user._id }];
  if (teamIds.length) personal.push({ team: { $in: teamIds } });
  if (user.role === USER_ROLES.SUPERVISOR)
    personal.push({ department: { $in: assignedDepartmentIds(user) } });
  return { $or: personal };
}

export async function taskScope(user) {
  if (user.role === USER_ROLES.CEO) return {};
  const direct = [{ assignedTo: user._id }, { reviewer: user._id }, { createdBy: user._id }];
  if (user.role === USER_ROLES.SUPERVISOR) {
    const projectIds = await Project.find(projectScope(user)).distinct('_id');
    direct.push({ project: { $in: projectIds } });
  }
  return { $or: direct };
}

export function canManageScoped(user, record, ownerField, departmentField = 'department') {
  if (user.role === USER_ROLES.CEO) return true;
  if (idOf(record[ownerField]) === idOf(user)) return true;
  return (
    user.role === USER_ROLES.SUPERVISOR &&
    assignedDepartmentIds(user).includes(idOf(record[departmentField]))
  );
}

export function isProjectManager(user, project) {
  return user.role === USER_ROLES.CEO || idOf(project.manager) === idOf(user);
}
