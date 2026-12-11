import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { hasPermission } from './permission.service.js';

export function idOf(value) {
  return value?._id?.toString?.() ?? value?.toString?.();
}

export function assignedDepartmentIds(user) {
  return [
    ...new Set(
      [idOf(user.department), ...(user.authorizedDepartments ?? []).map(idOf)].filter(Boolean),
    ),
  ];
}

export function employeeScopeFilter(user) {
  if (hasPermission(user, PERMISSIONS.EMPLOYEES_READ_ANY)) return {};
  if (
    user.role === USER_ROLES.SUPERVISOR &&
    hasPermission(user, PERMISSIONS.EMPLOYEES_READ_DEPARTMENT)
  ) {
    return { department: { $in: assignedDepartmentIds(user) } };
  }
  return { _id: user._id };
}

export function departmentScopeFilter(user) {
  if (hasPermission(user, PERMISSIONS.DEPARTMENTS_READ_ANY)) return {};
  return { _id: { $in: assignedDepartmentIds(user) } };
}

export function teamScopeFilter(user) {
  if (hasPermission(user, PERMISSIONS.TEAMS_READ_ANY)) return {};
  if (user.role === USER_ROLES.SUPERVISOR) {
    return {
      $or: [{ department: { $in: assignedDepartmentIds(user) } }, { supervisor: user._id }],
    };
  }
  return { _id: { $in: user.teams ?? [] } };
}

export function canManageTeam(user, team) {
  if (hasPermission(user, PERMISSIONS.TEAMS_UPDATE_ANY)) return true;
  return (
    hasPermission(user, PERMISSIONS.TEAMS_UPDATE_ASSIGNED) &&
    (assignedDepartmentIds(user).includes(idOf(team.department)) ||
      idOf(team.supervisor) === idOf(user))
  );
}

export function canUpdateEmployee(user, employee) {
  if (hasPermission(user, PERMISSIONS.EMPLOYEES_UPDATE_ANY)) return 'any';
  if (idOf(user) === idOf(employee) && hasPermission(user, PERMISSIONS.EMPLOYEES_UPDATE_SELF))
    return 'self';
  if (
    hasPermission(user, PERMISSIONS.EMPLOYEES_UPDATE_DEPARTMENT) &&
    assignedDepartmentIds(user).includes(idOf(employee.department))
  )
    return 'department';
  return false;
}
