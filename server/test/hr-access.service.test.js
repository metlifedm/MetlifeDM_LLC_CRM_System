import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { PERMISSIONS, USER_ROLES } from '../src/constants/auth.constants.js';
import { Attendance } from '../src/models/attendance.model.js';
import { WorkSchedule } from '../src/models/work-schedule.model.js';
import {
  calculateWorkDuration,
  resolveSchedule,
  workDateFor,
} from '../src/services/attendance.service.js';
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
  t.mock.method(WorkSchedule, 'find', () => ({
    sort: () => ({ lean: async () => [] }),
  }));
  assert.equal(await resolveSchedule({}, { required: false }), undefined);
  await assert.rejects(resolveSchedule({}), (error) => {
    assert.equal(error.code, 'WORK_SCHEDULE_MISSING');
    assert.equal(error.statusCode, 409);
    return true;
  });
});

test('attendance separates regular time from overtime after the selected shift duration', () => {
  const duration = calculateWorkDuration(
    new Date('2026-12-12T03:30:00.000Z'),
    new Date('2026-12-12T14:30:00.000Z'),
    { breakMinutes: 60, fullDayMinutes: 480 },
    3600,
  );
  assert.deepEqual(duration, {
    workedMinutes: 600,
    regularMinutes: 480,
    overtimeMinutes: 120,
  });
});

test('attendance deducts only measured intervals instead of the full allowance', () => {
  assert.deepEqual(
    calculateWorkDuration(
      new Date('2026-12-13T09:00:00.000Z'),
      new Date('2026-12-13T09:08:00.000Z'),
      { breakMinutes: 60, fullDayMinutes: 480 },
      0,
    ),
    { workedMinutes: 8, regularMinutes: 8, overtimeMinutes: 0 },
  );
});

test('employees must choose from available schedules when multiple shifts are active', async (t) => {
  const first = { _id: new mongoose.Types.ObjectId(), name: 'Morning' };
  const second = { _id: new mongoose.Types.ObjectId(), name: 'Evening' };
  t.mock.method(WorkSchedule, 'find', () => ({
    sort: () => ({ lean: async () => [first, second] }),
  }));

  await assert.rejects(resolveSchedule({}, { requireSelection: true }), (error) => {
    assert.equal(error.code, 'WORK_SCHEDULE_SELECTION_REQUIRED');
    return true;
  });
  assert.equal(
    (await resolveSchedule({}, { scheduleId: second._id }))._id.toString(),
    second._id.toString(),
  );
});

test('attendance persistence supports multiple schedules and overtime fields', () => {
  const scheduleIndexes = WorkSchedule.schema.indexes();
  assert.equal(
    scheduleIndexes.some(
      ([keys, options]) =>
        options.unique && keys.department === 1 && Object.keys(keys).length === 1,
    ),
    false,
  );
  assert.ok(Attendance.schema.path('regularMinutes'));
  assert.ok(Attendance.schema.path('overtimeMinutes'));
  assert.ok(Attendance.schema.path('intervals'));
  assert.ok(Attendance.schema.path('intervalSeconds'));
  assert.ok(Attendance.schema.path('calculationVersion'));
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
