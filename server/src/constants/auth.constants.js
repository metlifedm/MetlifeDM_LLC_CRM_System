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
  EMPLOYEES_CREATE: 'employees:create',
  EMPLOYEES_READ_ANY: 'employees:read:any',
  EMPLOYEES_READ_DEPARTMENT: 'employees:read:department',
  EMPLOYEES_READ_SELF: 'employees:read:self',
  EMPLOYEES_UPDATE_ANY: 'employees:update:any',
  EMPLOYEES_UPDATE_DEPARTMENT: 'employees:update:department',
  EMPLOYEES_UPDATE_SELF: 'employees:update:self',
  EMPLOYEES_ARCHIVE: 'employees:archive',
  DEPARTMENTS_CREATE: 'departments:create',
  DEPARTMENTS_READ_ANY: 'departments:read:any',
  DEPARTMENTS_READ_ASSIGNED: 'departments:read:assigned',
  DEPARTMENTS_UPDATE: 'departments:update',
  DEPARTMENTS_ARCHIVE: 'departments:archive',
  TEAMS_CREATE: 'teams:create',
  TEAMS_READ_ANY: 'teams:read:any',
  TEAMS_READ_ASSIGNED: 'teams:read:assigned',
  TEAMS_UPDATE_ANY: 'teams:update:any',
  TEAMS_UPDATE_ASSIGNED: 'teams:update:assigned',
  TEAMS_ARCHIVE: 'teams:archive',
});

export const ALL_PERMISSIONS = Object.freeze(Object.values(PERMISSIONS));

export const ROLE_PERMISSIONS = Object.freeze({
  [USER_ROLES.CEO]: Object.freeze([PERMISSIONS.ALL]),
  [USER_ROLES.SUPERVISOR]: Object.freeze([
    PERMISSIONS.ACCOUNT_READ_SELF,
    PERMISSIONS.ACCOUNT_CHANGE_PASSWORD_SELF,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.USERS_READ_DEPARTMENT,
    PERMISSIONS.EMPLOYEES_READ_DEPARTMENT,
    PERMISSIONS.EMPLOYEES_UPDATE_DEPARTMENT,
    PERMISSIONS.DEPARTMENTS_READ_ASSIGNED,
    PERMISSIONS.TEAMS_CREATE,
    PERMISSIONS.TEAMS_READ_ASSIGNED,
    PERMISSIONS.TEAMS_UPDATE_ASSIGNED,
  ]),
  [USER_ROLES.EMPLOYEE]: Object.freeze([
    PERMISSIONS.ACCOUNT_READ_SELF,
    PERMISSIONS.ACCOUNT_CHANGE_PASSWORD_SELF,
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.EMPLOYEES_READ_SELF,
    PERMISSIONS.EMPLOYEES_UPDATE_SELF,
    PERMISSIONS.DEPARTMENTS_READ_ASSIGNED,
    PERMISSIONS.TEAMS_READ_ASSIGNED,
  ]),
});

export const REFRESH_COOKIE_NAME = 'metlifedm_refresh';
