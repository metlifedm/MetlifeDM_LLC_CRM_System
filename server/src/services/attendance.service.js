import { ATTENDANCE_SOURCES, ATTENDANCE_STATUSES } from '../constants/hr.constants.js';
import { Attendance } from '../models/attendance.model.js';
import { Department } from '../models/department.model.js';
import { User } from '../models/user.model.js';
import { WorkSchedule } from '../models/work-schedule.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { canManageWorkforceEmployee, workforceScope } from './hr-access.service.js';
import { assignedDepartmentIds } from './organization-access.service.js';
import { hasPermission } from './permission.service.js';
import { PERMISSIONS } from '../constants/auth.constants.js';

const attendancePopulate = [
  { path: 'employee', select: 'firstName lastName employeeId department jobTitle' },
  { path: 'department', select: 'name code' },
  {
    path: 'schedule',
    select:
      'name timezone workingDays startTime endTime breakMinutes graceMinutes fullDayMinutes halfDayMinutes',
  },
  { path: 'adjustedBy', select: 'firstName lastName employeeId' },
];

function pagination(query, total) {
  return {
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

function localParts(date, timezone) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
}

export function workDateFor(date, timezone) {
  const parts = localParts(date, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function localMinutes(date, timezone) {
  const parts = localParts(date, timezone);
  return Number(parts.hour) * 60 + Number(parts.minute);
}

function clockMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function calculateWorkDuration(checkInAt, checkOutAt, schedule, intervalSeconds = 0) {
  const grossSeconds = Math.max(0, Math.floor((checkOutAt.getTime() - checkInAt.getTime()) / 1000));
  const workedMinutes = Math.max(0, Math.floor((grossSeconds - intervalSeconds) / 60));
  return {
    workedMinutes,
    regularMinutes: Math.min(workedMinutes, schedule.fullDayMinutes),
    overtimeMinutes: Math.max(0, workedMinutes - schedule.fullDayMinutes),
  };
}

function openInterval(attendance) {
  return attendance.intervals?.find((interval) => interval.startedAt && !interval.endedAt);
}

function intervalAllowanceSeconds(schedule) {
  return Math.max(0, (schedule.breakMinutes ?? 0) * 60);
}

function closeOpenInterval(attendance, schedule, endedAt) {
  const interval = openInterval(attendance);
  if (!interval) return 0;
  const remaining = Math.max(
    0,
    intervalAllowanceSeconds(schedule) - (attendance.intervalSeconds ?? 0),
  );
  const elapsed = Math.max(
    0,
    Math.floor((endedAt.getTime() - interval.startedAt.getTime()) / 1000),
  );
  const recorded = Math.min(elapsed, remaining);
  interval.endedAt = new Date(interval.startedAt.getTime() + recorded * 1000);
  interval.durationSeconds = recorded;
  attendance.intervalSeconds = (attendance.intervalSeconds ?? 0) + recorded;
  return recorded;
}

function completedAttendanceStatus(attendance, schedule) {
  if (attendance.workedMinutes < schedule.halfDayMinutes) return ATTENDANCE_STATUSES.HALF_DAY;
  return localMinutes(attendance.checkInAt, schedule.timezone) >
    clockMinutes(schedule.startTime) + schedule.graceMinutes
    ? ATTENDANCE_STATUSES.LATE
    : ATTENDANCE_STATUSES.PRESENT;
}

let legacyCalculationPromise;
async function ensureCurrentAttendanceCalculations() {
  if (!legacyCalculationPromise) {
    legacyCalculationPromise = (async () => {
      const legacyRecords = await Attendance.find({
        calculationVersion: { $exists: false },
        checkInAt: { $exists: true },
        checkOutAt: { $exists: true },
      })
        .select('_id schedule source checkInAt checkOutAt')
        .lean();
      if (!legacyRecords.length) return;
      const scheduleIds = [
        ...new Set(legacyRecords.map((record) => record.schedule?.toString()).filter(Boolean)),
      ];
      const schedules = await WorkSchedule.find({ _id: { $in: scheduleIds } }).lean();
      const scheduleById = new Map(
        schedules.map((schedule) => [schedule._id.toString(), schedule]),
      );
      const operations = legacyRecords.flatMap((record) => {
        const schedule = scheduleById.get(record.schedule?.toString());
        if (!schedule) return [];
        const duration = calculateWorkDuration(record.checkInAt, record.checkOutAt, schedule, 0);
        const status =
          record.source === ATTENDANCE_SOURCES.SELF_SERVICE
            ? completedAttendanceStatus({ ...record, ...duration }, schedule)
            : undefined;
        return [
          {
            updateOne: {
              filter: { _id: record._id, calculationVersion: { $exists: false } },
              update: {
                $set: {
                  ...duration,
                  ...(status && { status }),
                  intervalSeconds: 0,
                  intervals: [],
                  calculationVersion: 2,
                },
              },
            },
          },
        ];
      });
      if (operations.length) await Attendance.bulkWrite(operations, { ordered: false });
    })().catch((error) => {
      legacyCalculationPromise = undefined;
      throw error;
    });
  }
  return legacyCalculationPromise;
}

export async function listAvailableSchedules(employee) {
  const departmentOptions = employee.department ? [{ department: employee.department }] : [];
  const schedules = await WorkSchedule.find({
    archivedAt: null,
    active: true,
    $or: [...departmentOptions, { department: { $exists: false } }, { department: null }],
  })
    .sort({ name: 1 })
    .lean();
  return schedules.sort((left, right) => {
    const leftScoped = left.department?.toString() === employee.department?.toString();
    const rightScoped = right.department?.toString() === employee.department?.toString();
    return Number(rightScoped) - Number(leftScoped) || left.name.localeCompare(right.name);
  });
}

export async function resolveSchedule(
  employee,
  { required = true, scheduleId, requireSelection = false } = {},
) {
  const schedules = await listAvailableSchedules(employee);
  const resolved = scheduleId
    ? schedules.find((item) => item._id.toString() === scheduleId.toString())
    : schedules[0];
  if (scheduleId && !resolved)
    throw new AppError('The selected work schedule is not available to your account', {
      statusCode: 422,
      code: 'WORK_SCHEDULE_NOT_AVAILABLE',
    });
  if (!scheduleId && requireSelection && schedules.length > 1)
    throw new AppError('Select a work schedule before checking in', {
      statusCode: 409,
      code: 'WORK_SCHEDULE_SELECTION_REQUIRED',
    });
  if (!resolved && required)
    throw new AppError('No active work schedule is configured for your department', {
      statusCode: 409,
      code: 'WORK_SCHEDULE_MISSING',
    });
  return resolved;
}

function validateTimezone(timezone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format();
  } catch {
    throw new AppError('Timezone must be a valid IANA timezone', {
      statusCode: 422,
      code: 'INVALID_TIMEZONE',
    });
  }
}

async function validateScheduleDepartment(department) {
  if (department && !(await Department.exists({ _id: department, archivedAt: null })))
    throw new AppError('Schedule department was not found', {
      statusCode: 422,
      code: 'DEPARTMENT_NOT_FOUND',
    });
}

async function activeEmployee(id) {
  const employee = await User.findOne({ _id: id, archivedAt: null });
  if (!employee)
    throw new AppError('Employee was not found', { statusCode: 404, code: 'EMPLOYEE_NOT_FOUND' });
  return employee;
}

export async function listAttendance(query, user) {
  await ensureCurrentAttendanceCalculations();
  const filters = [workforceScope(user)];
  if (query.employee) filters.push({ employee: query.employee });
  if (query.department) filters.push({ department: query.department });
  if (query.status) filters.push({ status: query.status });
  if (query.from || query.to) {
    filters.push({
      workDate: {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lte: query.to } : {}),
      },
    });
  }
  const filter = { $and: filters };
  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .sort({ workDate: -1, checkInAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate(attendancePopulate),
    Attendance.countDocuments(filter),
  ]);
  return { records, pagination: pagination(query, total) };
}

export async function getAttendanceSummary(query, user) {
  await ensureCurrentAttendanceCalculations();
  const month = query.month ?? new Date().toISOString().slice(0, 7);
  const filters = [workforceScope(user), { workDate: { $regex: `^${month}` } }];
  if (query.employee) filters.push({ employee: query.employee });
  if (query.department) filters.push({ department: query.department });
  const [summary] = await Attendance.aggregate([
    { $match: { $and: filters } },
    {
      $group: {
        _id: null,
        totalRecords: { $sum: 1 },
        present: {
          $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] },
        },
        late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
        halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half_day'] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
        leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
        workedMinutes: { $sum: '$workedMinutes' },
        overtimeMinutes: { $sum: '$overtimeMinutes' },
      },
    },
  ]);
  return {
    month,
    totalRecords: summary?.totalRecords ?? 0,
    present: summary?.present ?? 0,
    late: summary?.late ?? 0,
    halfDays: summary?.halfDays ?? 0,
    absent: summary?.absent ?? 0,
    leave: summary?.leave ?? 0,
    workedMinutes: summary?.workedMinutes ?? 0,
    overtimeMinutes: summary?.overtimeMinutes ?? 0,
  };
}

function scheduleDay(schedule) {
  const workDate = workDateFor(new Date(), schedule.timezone);
  const weekday = new Date(`${workDate}T00:00:00.000Z`).getUTCDay();
  return { workDate, isWorkingDay: schedule.workingDays.includes(weekday) };
}

function publicToday({ attendance, schedule, schedules, configurationRequired = false }) {
  if (!schedule)
    return {
      attendance: attendance ?? null,
      schedule: null,
      schedules,
      workDate: null,
      isWorkingDay: false,
      selectionRequired: schedules.length > 1,
      configurationRequired,
    };
  const { workDate, isWorkingDay } = scheduleDay(schedule);
  return {
    attendance: attendance ?? null,
    schedule,
    schedules,
    workDate,
    isWorkingDay,
    selectionRequired: false,
    configurationRequired,
  };
}

export async function getTodayAttendance(user, scheduleId) {
  await ensureCurrentAttendanceCalculations();
  const employee = await activeEmployee(user._id);
  const schedules = await listAvailableSchedules(employee);
  if (!schedules.length) return publicToday({ schedules, configurationRequired: true });

  if (scheduleId && !schedules.some((item) => item._id.toString() === scheduleId.toString()))
    throw new AppError('The selected work schedule is not available to your account', {
      statusCode: 422,
      code: 'WORK_SCHEDULE_NOT_AVAILABLE',
    });

  const currentAttendance = await Attendance.findOne({
    employee: user._id,
    $or: schedules.map((schedule) => ({
      schedule: schedule._id,
      workDate: scheduleDay(schedule).workDate,
    })),
  })
    .sort({ checkInAt: -1 })
    .populate(attendancePopulate);
  if (currentAttendance) {
    const attendanceSchedule = currentAttendance.schedule?.toJSON
      ? currentAttendance.schedule.toJSON()
      : currentAttendance.schedule;
    return publicToday({ attendance: currentAttendance, schedule: attendanceSchedule, schedules });
  }

  const selectedSchedule = scheduleId
    ? schedules.find((item) => item._id.toString() === scheduleId.toString())
    : schedules.length === 1
      ? schedules[0]
      : null;
  return publicToday({ schedule: selectedSchedule, schedules });
}

export async function checkIn(user, input, context) {
  if (!hasPermission(user, PERMISSIONS.ATTENDANCE_CHECK_SELF))
    throw new AppError('You cannot check in', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const employee = await activeEmployee(user._id);
  const schedule = await resolveSchedule(employee, {
    scheduleId: input.schedule,
    requireSelection: true,
  });
  const now = new Date();
  const workDate = workDateFor(now, schedule.timezone);
  const weekday = new Date(`${workDate}T00:00:00.000Z`).getUTCDay();
  if (!schedule.workingDays.includes(weekday))
    throw new AppError('Today is not a working day in your assigned schedule', {
      statusCode: 409,
      code: 'NON_WORKING_DAY',
    });
  if (
    await Attendance.exists({
      employee: user._id,
      checkInAt: { $exists: true },
      checkOutAt: { $exists: false },
    })
  )
    throw new AppError('Complete your open attendance shift before checking in again', {
      statusCode: 409,
      code: 'OPEN_ATTENDANCE_SHIFT',
    });
  const status =
    localMinutes(now, schedule.timezone) > clockMinutes(schedule.startTime) + schedule.graceMinutes
      ? ATTENDANCE_STATUSES.LATE
      : ATTENDANCE_STATUSES.PRESENT;
  let attendance;
  try {
    attendance = await Attendance.create({
      employee: user._id,
      department: employee.department,
      schedule: schedule._id,
      workDate,
      checkInAt: now,
      status,
      source: ATTENDANCE_SOURCES.SELF_SERVICE,
      note: input.note,
    });
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError('You have already checked in for this work date', {
        statusCode: 409,
        code: 'ALREADY_CHECKED_IN',
      });
    throw error;
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'attendance.checked_in',
    targetType: 'Attendance',
    targetId: attendance._id,
    ...context,
  });
  return attendance.populate(attendancePopulate);
}

export async function checkOut(user, note, context) {
  if (!hasPermission(user, PERMISSIONS.ATTENDANCE_CHECK_SELF))
    throw new AppError('You cannot check out', { statusCode: 403, code: 'PERMISSION_DENIED' });
  const now = new Date();
  const attendance = await Attendance.findOne({
    employee: user._id,
    checkInAt: { $exists: true },
    checkOutAt: { $exists: false },
  }).sort({ checkInAt: -1 });
  if (!attendance?.checkInAt)
    throw new AppError('Check in before checking out', {
      statusCode: 409,
      code: 'CHECK_IN_REQUIRED',
    });
  if (attendance.checkOutAt)
    throw new AppError('You have already checked out for this work date', {
      statusCode: 409,
      code: 'ALREADY_CHECKED_OUT',
    });
  const schedule =
    (attendance.schedule && (await WorkSchedule.findById(attendance.schedule).lean())) ??
    (await resolveSchedule(await activeEmployee(user._id)));
  closeOpenInterval(attendance, schedule, now);
  attendance.checkOutAt = now;
  Object.assign(
    attendance,
    calculateWorkDuration(attendance.checkInAt, now, schedule, attendance.intervalSeconds),
  );
  attendance.status = completedAttendanceStatus(attendance, schedule);
  attendance.calculationVersion = 2;
  if (note) attendance.note = note;
  await attendance.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'attendance.checked_out',
    targetType: 'Attendance',
    targetId: attendance._id,
    metadata: {
      workedMinutes: attendance.workedMinutes,
      regularMinutes: attendance.regularMinutes,
      overtimeMinutes: attendance.overtimeMinutes,
    },
    ...context,
  });
  return attendance.populate(attendancePopulate);
}

export async function startInterval(user, context) {
  if (!hasPermission(user, PERMISSIONS.ATTENDANCE_CHECK_SELF))
    throw new AppError('You cannot start an interval', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const attendance = await Attendance.findOne({
    employee: user._id,
    checkInAt: { $exists: true },
    checkOutAt: { $exists: false },
  }).sort({ checkInAt: -1 });
  if (!attendance)
    throw new AppError('Check in before starting an interval', {
      statusCode: 409,
      code: 'CHECK_IN_REQUIRED',
    });
  if (openInterval(attendance))
    throw new AppError('An interval is already running', {
      statusCode: 409,
      code: 'INTERVAL_ALREADY_RUNNING',
    });
  const schedule = await WorkSchedule.findById(attendance.schedule).lean();
  if (!schedule || intervalAllowanceSeconds(schedule) === 0)
    throw new AppError('This schedule does not include an interval allowance', {
      statusCode: 409,
      code: 'INTERVAL_NOT_AVAILABLE',
    });
  if ((attendance.intervalSeconds ?? 0) >= intervalAllowanceSeconds(schedule))
    throw new AppError('Your interval allowance has been fully used', {
      statusCode: 409,
      code: 'INTERVAL_ALLOWANCE_EXHAUSTED',
    });
  const now = new Date();
  attendance.intervals.push({ startedAt: now });
  await attendance.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'attendance.interval.started',
    targetType: 'Attendance',
    targetId: attendance._id,
    ...context,
  });
  return attendance.populate(attendancePopulate);
}

export async function endInterval(user, context) {
  if (!hasPermission(user, PERMISSIONS.ATTENDANCE_CHECK_SELF))
    throw new AppError('You cannot end an interval', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const attendance = await Attendance.findOne({
    employee: user._id,
    checkInAt: { $exists: true },
    checkOutAt: { $exists: false },
  }).sort({ checkInAt: -1 });
  if (!attendance)
    throw new AppError('No open attendance shift was found', {
      statusCode: 409,
      code: 'CHECK_IN_REQUIRED',
    });
  if (!openInterval(attendance))
    throw new AppError('No interval is currently running', {
      statusCode: 409,
      code: 'INTERVAL_NOT_RUNNING',
    });
  const schedule = await WorkSchedule.findById(attendance.schedule).lean();
  if (!schedule)
    throw new AppError('The attendance schedule is unavailable', {
      statusCode: 409,
      code: 'WORK_SCHEDULE_MISSING',
    });
  const now = new Date();
  const recordedSeconds = closeOpenInterval(attendance, schedule, now);
  await attendance.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'attendance.interval.ended',
    targetType: 'Attendance',
    targetId: attendance._id,
    metadata: { recordedSeconds, totalIntervalSeconds: attendance.intervalSeconds },
    ...context,
  });
  return attendance.populate(attendancePopulate);
}

export async function adjustAttendance(id, input, user, context) {
  const attendance = await Attendance.findById(id);
  if (!attendance)
    throw new AppError('Attendance record was not found', {
      statusCode: 404,
      code: 'ATTENDANCE_NOT_FOUND',
    });
  const employee = await activeEmployee(attendance.employee);
  const permitted =
    hasPermission(user, PERMISSIONS.ATTENDANCE_ADJUST_ANY) ||
    (hasPermission(user, PERMISSIONS.ATTENDANCE_ADJUST_DEPARTMENT) &&
      canManageWorkforceEmployee(user, employee) &&
      user._id.toString() !== employee._id.toString());
  if (!permitted)
    throw new AppError('You cannot adjust this attendance record', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  Object.assign(attendance, input, {
    adjustedBy: user._id,
    source: ATTENDANCE_SOURCES.MANUAL,
  });
  if (attendance.checkInAt && attendance.checkOutAt) {
    if (attendance.checkOutAt <= attendance.checkInAt)
      throw new AppError('Check-out must be after check-in', {
        statusCode: 422,
        code: 'INVALID_ATTENDANCE_TIMES',
      });
    const schedule = attendance.schedule ? await WorkSchedule.findById(attendance.schedule) : null;
    Object.assign(
      attendance,
      calculateWorkDuration(
        attendance.checkInAt,
        attendance.checkOutAt,
        { fullDayMinutes: schedule?.fullDayMinutes ?? 2880 },
        attendance.intervalSeconds ?? 0,
      ),
    );
    attendance.calculationVersion = 2;
  }
  await attendance.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'attendance.adjusted',
    targetType: 'Attendance',
    targetId: attendance._id,
    metadata: { reason: input.adjustmentReason, fields: Object.keys(input) },
    ...context,
  });
  return attendance.populate(attendancePopulate);
}

export async function listSchedules(user) {
  const departments = assignedDepartmentIds(user);
  const filter = hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE)
    ? { archivedAt: null }
    : {
        archivedAt: null,
        active: true,
        $or: [
          ...(departments.length ? [{ department: { $in: departments } }] : []),
          { department: { $exists: false } },
          { department: null },
        ],
      };
  return WorkSchedule.find(filter)
    .sort({ department: 1, name: 1 })
    .populate('department', 'name code');
}

export async function createSchedule(input, user, context) {
  if (!hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE))
    throw new AppError('Only HR administrators can configure schedules', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  validateTimezone(input.timezone);
  await validateScheduleDepartment(input.department);
  const schedule = await WorkSchedule.create({ ...input, createdBy: user._id });
  await recordAuditEvent({
    actor: user._id,
    action: 'work_schedule.created',
    targetType: 'WorkSchedule',
    targetId: schedule._id,
    ...context,
  });
  return schedule.populate('department', 'name code');
}

export async function updateSchedule(id, input, user, context) {
  if (!hasPermission(user, PERMISSIONS.HR_SETTINGS_MANAGE))
    throw new AppError('Only HR administrators can configure schedules', {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
    });
  const schedule = await WorkSchedule.findOne({ _id: id, archivedAt: null });
  if (!schedule)
    throw new AppError('Work schedule was not found', {
      statusCode: 404,
      code: 'WORK_SCHEDULE_NOT_FOUND',
    });
  const nextTimezone = input.timezone ?? schedule.timezone;
  validateTimezone(nextTimezone);
  await validateScheduleDepartment(input.department);
  Object.assign(schedule, input);
  if (schedule.endTime <= schedule.startTime)
    throw new AppError('End time must be after start time', {
      statusCode: 422,
      code: 'INVALID_SCHEDULE_HOURS',
    });
  if (schedule.halfDayMinutes > schedule.fullDayMinutes)
    throw new AppError('Half-day minutes cannot exceed full-day minutes', {
      statusCode: 422,
      code: 'INVALID_SCHEDULE_MINUTES',
    });
  await schedule.save();
  await recordAuditEvent({
    actor: user._id,
    action: 'work_schedule.updated',
    targetType: 'WorkSchedule',
    targetId: schedule._id,
    metadata: { fields: Object.keys(input) },
    ...context,
  });
  return schedule.populate('department', 'name code');
}
