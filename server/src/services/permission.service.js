import { PERMISSIONS, ROLE_PERMISSIONS, USER_ROLES } from '../constants/auth.constants.js';

function toStringId(value) {
  return value?._id?.toString?.() ?? value?.toString?.();
}

export function hasPermission(user, permission) {
  if (!user) return false;

  const denied = user.permissionOverrides?.denials ?? [];
  if (denied.includes(PERMISSIONS.ALL) || denied.includes(permission)) return false;

  const granted = user.permissionOverrides?.grants ?? [];
  if (granted.includes(PERMISSIONS.ALL) || granted.includes(permission)) return true;

  const rolePermissions = ROLE_PERMISSIONS[user.role] ?? [];
  return rolePermissions.includes(PERMISSIONS.ALL) || rolePermissions.includes(permission);
}

export function canReadUser(actor, target) {
  if (!actor || !target) return false;

  if (toStringId(actor) === toStringId(target)) {
    return hasPermission(actor, PERMISSIONS.ACCOUNT_READ_SELF);
  }

  if (hasPermission(actor, PERMISSIONS.USERS_READ_ANY)) return true;

  if (
    actor.role === USER_ROLES.SUPERVISOR &&
    hasPermission(actor, PERMISSIONS.USERS_READ_DEPARTMENT)
  ) {
    const departmentId = toStringId(target.department);
    const authorizedDepartments = (actor.authorizedDepartments ?? []).map(toStringId);
    return Boolean(departmentId && authorizedDepartments.includes(departmentId));
  }

  return false;
}
