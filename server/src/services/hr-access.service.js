import { PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';
import { assignedDepartmentIds, idOf } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';

export function workforceScope(user, employeeField = 'employee', departmentField = 'department') {
  if (hasPermission(user, PERMISSIONS.ATTENDANCE_READ_ANY)) return {};
  if (
    user.role === USER_ROLES.SUPERVISOR &&
    hasPermission(user, PERMISSIONS.ATTENDANCE_READ_DEPARTMENT)
  )
    return {
      $or: [
        { [employeeField]: user._id },
        { [departmentField]: { $in: assignedDepartmentIds(user) } },
      ],
    };
  if (hasPermission(user, PERMISSIONS.ATTENDANCE_READ_SELF)) return { [employeeField]: user._id };
  return { [employeeField]: null };
}

export function leaveScope(user) {
  if (hasPermission(user, PERMISSIONS.LEAVE_READ_ANY)) return {};
  if (user.role === USER_ROLES.SUPERVISOR && hasPermission(user, PERMISSIONS.LEAVE_READ_DEPARTMENT))
    return {
      $or: [{ employee: user._id }, { department: { $in: assignedDepartmentIds(user) } }],
    };
  if (hasPermission(user, PERMISSIONS.LEAVE_READ_SELF)) return { employee: user._id };
  return { employee: null };
}

export function canManageWorkforceEmployee(user, employee) {
  if (user.role === USER_ROLES.CEO) return true;
  return (
    idOf(user) === idOf(employee) ||
    (user.role === USER_ROLES.SUPERVISOR &&
      assignedDepartmentIds(user).includes(idOf(employee.department)))
  );
}

export function canReviewDepartment(user, department) {
  if (hasPermission(user, PERMISSIONS.LEAVE_REVIEW_ANY)) return true;
  return (
    hasPermission(user, PERMISSIONS.LEAVE_REVIEW_DEPARTMENT) &&
    assignedDepartmentIds(user).includes(idOf(department))
  );
}

export function canReadLeaveForEmployee(user, employee) {
  if (hasPermission(user, PERMISSIONS.LEAVE_READ_ANY)) return true;
  if (
    hasPermission(user, PERMISSIONS.LEAVE_READ_DEPARTMENT) &&
    assignedDepartmentIds(user).includes(idOf(employee.department))
  )
    return true;
  return hasPermission(user, PERMISSIONS.LEAVE_READ_SELF) && idOf(user) === idOf(employee);
}
