export const USER_ROLES = Object.freeze({
  CEO: 'ceo',
  SUPERVISOR: 'supervisor',
  EMPLOYEE: 'employee',
});

export const USER_STATUSES = Object.freeze({
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  DISABLED: 'disabled',
});

export const PERMISSIONS = Object.freeze({
  ALL: '*',
  ACCOUNT_READ_SELF: 'account:read:self',
  ACCOUNT_CHANGE_PASSWORD_SELF: 'account:change-password:self',
  DASHBOARD_VIEW: 'dashboard:view',
  USERS_CREATE: 'users:create',
  USERS_READ_ANY: 'users:read:any',
  USERS_READ_DEPARTMENT: 'users:read:department',
  ROLES_MANAGE: 'roles:manage',
  SESSIONS_REVOKE_ANY: 'sessions:revoke:any',
});

export const ALL_PERMISSIONS = Object.freeze(Object.values(PERMISSIONS));

export const ROLE_PERMISSIONS = Object.freeze({
  [USER_ROLES.CEO]: Object.freeze([PERMISSIONS.ALL]),
  [USER_ROLES.SUPERVISOR]: Object.freeze([
    PERMISSIONS.ACCOUNT_READ_SELF,
    PERMISSIONS.ACCOUNT_CHANGE_PASSWORD_SELF,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.USERS_READ_DEPARTMENT,
  ]),
  [USER_ROLES.EMPLOYEE]: Object.freeze([
    PERMISSIONS.ACCOUNT_READ_SELF,
    PERMISSIONS.ACCOUNT_CHANGE_PASSWORD_SELF,
    PERMISSIONS.DASHBOARD_VIEW,
  ]),
});

export const REFRESH_COOKIE_NAME = 'metlifedm_refresh';
