import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { WorkSchedule } from '../src/models/work-schedule.model.js';
import { resolveSchedule, workDateFor } from '../src/services/attendance.service.js';
import {
  canManageWorkforceEmployee,
  canReviewDepartment,
  leaveScope,
  workforceScope,
} from '../src/services/hr-access.service.js';
import { hasPermission } from '../src/services/permission.service.js';
import { createScheduleSchema, updateScheduleSchema } from '../src/validation/hr.schemas.js';

test('work dates respect the assigned schedule timezone at day boundaries', () => {
  const instant = new Date('2026-12-12T02:00:00.000Z');
  assert.equal(workDateFor(instant, 'America/New_York'), '2026-12-11');
  assert.equal(workDateFor(instant, 'Asia/Kolkata'), '2026-12-12');
});

test('attendance today can represent missing configuration without failing the page', async (t) => {
  t.mock.method(WorkSchedule, 'find', () => ({ lean: async () => [] }));
  assert.equal(await resolveSchedule({}, { required: false }), undefined);
  await assert.rejects(resolveSchedule({}), (error) => {
    assert.equal(error.code, 'WORK_SCHEDULE_MISSING');
    assert.equal(error.statusCode, 409);
    return true;
  });
});

test('CEO has company-wide HR access and management permissions', () => {
  const ceo = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.CEO };
  assert.deepEqual(workforceScope(ceo), {});
  assert.deepEqual(leaveScope(ceo), {});
  assert.equal(hasPermission(ceo, PERMISSIONS.HR_SETTINGS_MANAGE), true);
  assert.equal(hasPermission(ceo, PERMISSIONS.LEAVE_BALANCE_ADJUST), true);
});

test('supervisors are restricted to primary and authorized departments', () => {
  const primary = new mongoose.Types.ObjectId();
  const delegated = new mongoose.Types.ObjectId();
  const outside = new mongoose.Types.ObjectId();
  const supervisor = {
    _id: new mongoose.Types.ObjectId(),
    role: USER_ROLES.SUPERVISOR,
    department: primary,
    authorizedDepartments: [delegated],
  };
  const expected = [primary.toString(), delegated.toString()];

  assert.deepEqual(workforceScope(supervisor).$or[1].department.$in, expected);
  assert.deepEqual(leaveScope(supervisor).$or[1].department.$in, expected);
  assert.equal(canReviewDepartment(supervisor, delegated), true);
  assert.equal(canReviewDepartment(supervisor, outside), false);
  assert.equal(canManageWorkforceEmployee(supervisor, { department: primary }), true);
  assert.equal(canManageWorkforceEmployee(supervisor, { department: outside }), false);
  assert.equal(hasPermission(supervisor, PERMISSIONS.HR_SETTINGS_MANAGE), false);
});

test('employees only access their own attendance and leave records', () => {
  const employee = { _id: new mongoose.Types.ObjectId(), role: USER_ROLES.EMPLOYEE };
  assert.deepEqual(workforceScope(employee), { employee: employee._id });
  assert.deepEqual(leaveScope(employee), { employee: employee._id });
  assert.equal(hasPermission(employee, PERMISSIONS.ATTENDANCE_CHECK_SELF), true);
  assert.equal(hasPermission(employee, PERMISSIONS.LEAVE_REQUEST_SELF), true);
  assert.equal(hasPermission(employee, PERMISSIONS.LEAVE_REVIEW_DEPARTMENT), false);
});

test('work schedule contracts validate hours and allow state-only updates', () => {
  const valid = createScheduleSchema.safeParse({
    body: {
      name: 'Standard schedule',
      timezone: 'America/New_York',
      workingDays: [1, 2, 3, 4, 5],
      startTime: '09:00',
      endTime: '18:00',
    },
  });
  assert.equal(valid.success, true);

  const invalid = createScheduleSchema.safeParse({
    body: {
      name: 'Invalid schedule',
      timezone: 'UTC',
      workingDays: [1],
      startTime: '18:00',
      endTime: '09:00',
    },
  });
  assert.equal(invalid.success, false);
  assert.equal(
    updateScheduleSchema.safeParse({
      params: { scheduleId: 'a'.repeat(24) },
      body: { active: false },
    }).success,
    true,
  );
});
