import { Router } from 'express';
import {
  adjustAttendanceController,
  attendanceSummaryController,
  checkInController,
  checkOutController,
  createScheduleController,
  endIntervalController,
  listAttendanceController,
  listSchedulesController,
  startIntervalController,
  todayAttendanceController,
  updateScheduleController,
} from '../controllers/hr.controller.js';
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  adjustAttendanceSchema,
  attendanceCheckInSchema,
  attendanceListSchema,
  attendanceNoteSchema,
  attendanceSummarySchema,
  attendanceTodaySchema,
  createScheduleSchema,
  updateScheduleSchema,
} from '../validation/hr.schemas.js';

export const attendanceRouter = Router();
attendanceRouter.use(authenticate, requirePasswordChangeComplete);
attendanceRouter.get('/', validate(attendanceListSchema), listAttendanceController);
attendanceRouter.get('/summary', validate(attendanceSummarySchema), attendanceSummaryController);
attendanceRouter.get('/today', validate(attendanceTodaySchema), todayAttendanceController);
attendanceRouter.post('/check-in', validate(attendanceCheckInSchema), checkInController);
attendanceRouter.post('/check-out', validate(attendanceNoteSchema), checkOutController);
attendanceRouter.post('/interval/start', startIntervalController);
attendanceRouter.post('/interval/end', endIntervalController);
attendanceRouter.patch(
  '/:attendanceId',
  validate(adjustAttendanceSchema),
  adjustAttendanceController,
);
attendanceRouter.get('/settings/schedules', listSchedulesController);
attendanceRouter.post(
  '/settings/schedules',
  validate(createScheduleSchema),
  createScheduleController,
);
attendanceRouter.patch(
  '/settings/schedules/:scheduleId',
  validate(updateScheduleSchema),
  updateScheduleController,
);
