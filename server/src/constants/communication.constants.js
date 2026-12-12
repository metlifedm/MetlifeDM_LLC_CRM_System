export const CONVERSATION_TYPES = Object.freeze({
  DIRECT: 'direct',
  GROUP: 'group',
  PROJECT: 'project',
  TEAM: 'team',
});

export const MESSAGE_TYPES = Object.freeze({
  TEXT: 'text',
  SYSTEM: 'system',
});

export const ANNOUNCEMENT_AUDIENCES = Object.freeze({
  COMPANY: 'company',
  DEPARTMENTS: 'departments',
  TEAMS: 'teams',
  ROLES: 'roles',
});

export const ANNOUNCEMENT_PRIORITIES = Object.freeze({
  NORMAL: 'normal',
  IMPORTANT: 'important',
  URGENT: 'urgent',
});

export const NOTIFICATION_TYPES = Object.freeze({
  MESSAGE: 'message',
  ANNOUNCEMENT: 'announcement',
  TASK: 'task',
  LEAVE: 'leave',
  PROJECT: 'project',
  FINANCE: 'finance',
  SYSTEM: 'system',
});
