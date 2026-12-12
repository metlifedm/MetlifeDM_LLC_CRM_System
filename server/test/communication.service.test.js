import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { NotificationPreference } from '../src/models/notification-preference.model.js';
import { notificationInternals } from '../src/services/notification.service.js';
import { hasPermission } from '../src/services/permission.service.js';
import {
  createAnnouncementSchema,
  createConversationSchema,
  notificationSectionSchema,
  updateNotificationPreferencesSchema,
} from '../src/validation/communication.schemas.js';

test('all authenticated company roles receive communication and notification permissions', () => {
  for (const role of Object.values(USER_ROLES)) {
    const user = { _id: new mongoose.Types.ObjectId(), role };
    assert.equal(hasPermission(user, PERMISSIONS.COMMUNICATION_USE), true);
    assert.equal(hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_READ), true);
    assert.equal(hasPermission(user, PERMISSIONS.NOTIFICATIONS_READ_SELF), true);
  }
});

test('notifications resolve to their destination sidebar section', () => {
  assert.equal(
    notificationInternals.notificationSectionFrom({ link: '/leads?stage=new', type: 'system' }),
    'leads',
  );
  assert.equal(
    notificationInternals.notificationSectionFrom({ link: '/projects/123', type: 'system' }),
    'projects',
  );
  assert.equal(notificationInternals.notificationSectionFrom({ type: 'task' }), 'tasks');
  assert.equal(
    notificationInternals.notificationSectionFrom({ section: 'clients', type: 'system' }),
    'clients',
  );
});

test('notification section read contract only accepts known CRM sections', () => {
  assert.equal(
    notificationSectionSchema.safeParse({ params: { section: 'finance' } }).success,
    true,
  );
  assert.equal(notificationSectionSchema.safeParse({ params: { section: '$all' } }).success, false);
});

test('announcement publishing permissions preserve management boundaries', () => {
  const supervisor = { role: USER_ROLES.SUPERVISOR };
  const employee = { role: USER_ROLES.EMPLOYEE };
  const ceo = { role: USER_ROLES.CEO };
  assert.equal(hasPermission(supervisor, PERMISSIONS.ANNOUNCEMENTS_CREATE_DEPARTMENT), true);
  assert.equal(hasPermission(supervisor, PERMISSIONS.ANNOUNCEMENTS_CREATE_COMPANY), false);
  assert.equal(hasPermission(employee, PERMISSIONS.ANNOUNCEMENTS_CREATE_DEPARTMENT), false);
  assert.equal(hasPermission(ceo, PERMISSIONS.ANNOUNCEMENTS_CREATE_COMPANY), true);
});

test('direct and group conversation contracts reject ambiguous membership', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  assert.equal(
    createConversationSchema.safeParse({
      body: { type: 'direct', participants: [userId] },
    }).success,
    true,
  );
  assert.equal(
    createConversationSchema.safeParse({ body: { type: 'direct', participants: [] } }).success,
    false,
  );
  assert.equal(
    createConversationSchema.safeParse({
      body: { type: 'group', participants: [userId] },
    }).success,
    false,
  );
});

test('targeted announcements require a real target selection', () => {
  const departmentId = new mongoose.Types.ObjectId().toString();
  assert.equal(
    createAnnouncementSchema.safeParse({
      body: {
        title: 'Department update',
        body: 'A useful update',
        audience: 'departments',
        departments: [departmentId],
      },
    }).success,
    true,
  );
  assert.equal(
    createAnnouncementSchema.safeParse({
      body: { title: 'Missing target', body: 'A useful update', audience: 'teams' },
    }).success,
    false,
  );
});

test('notification preferences default email delivery to opt-in', () => {
  const preference = new NotificationPreference({ user: new mongoose.Types.ObjectId() });
  assert.equal(preference.inApp.messages, true);
  assert.equal(preference.inApp.tasks, true);
  assert.equal(preference.email.messages, false);
  assert.equal(preference.email.tasks, false);
  assert.equal(
    updateNotificationPreferencesSchema.safeParse({
      body: { email: { leave: true } },
    }).success,
    true,
  );
});
