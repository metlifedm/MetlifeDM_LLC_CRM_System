import {
  adjustAttendance,
  checkIn,
  checkOut,
  createSchedule,
  endInterval,
  getAttendanceSummary,
  getTodayAttendance,
  listAttendance,
  listSchedules,
  startInterval,
  updateSchedule,
} from '../services/attendance.service.js';
import {
  adjustLeaveBalance,
  cancelLeaveRequest,
  createLeaveCategory,
  createLeaveRequest,
  listLeaveBalances,
  listLeaveCategories,
  listLeaveRequests,
  reviewLeaveRequest,
  updateLeaveCategory,
} from '../services/leave.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const listAttendanceController = asyncHandler(async (request, response) => {
  const result = await listAttendance(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: result });
});
export const attendanceSummaryController = asyncHandler(async (request, response) => {
  const summary = await getAttendanceSummary(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: { summary } });
});
export const todayAttendanceController = asyncHandler(async (request, response) => {
  const result = await getTodayAttendance(request.user, request.validatedQuery.schedule);
  response.status(200).json({ success: true, data: result });
});
export const checkInController = asyncHandler(async (request, response) => {
  const attendance = await checkIn(request.user, request.body, getRequestContext(request));
  response.status(201).json({ success: true, data: { attendance } });
});
export const checkOutController = asyncHandler(async (request, response) => {
  const attendance = await checkOut(request.user, request.body.note, getRequestContext(request));
  response.status(200).json({ success: true, data: { attendance } });
});
export const startIntervalController = asyncHandler(async (request, response) => {
  const attendance = await startInterval(request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { attendance } });
});
export const endIntervalController = asyncHandler(async (request, response) => {
  const attendance = await endInterval(request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { attendance } });
});
export const adjustAttendanceController = asyncHandler(async (request, response) => {
  const attendance = await adjustAttendance(
    request.params.attendanceId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { attendance } });
});
export const listSchedulesController = asyncHandler(async (request, response) => {
  const schedules = await listSchedules(request.user);
  response.status(200).json({ success: true, data: { schedules } });
});
export const createScheduleController = asyncHandler(async (request, response) => {
  const schedule = await createSchedule(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { schedule } });
});
export const updateScheduleController = asyncHandler(async (request, response) => {
  const schedule = await updateSchedule(
    request.params.scheduleId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { schedule } });
});

export const listLeaveCategoriesController = asyncHandler(async (request, response) => {
  const categories = await listLeaveCategories(request.user);
  response.status(200).json({ success: true, data: { categories } });
});
export const createLeaveCategoryController = asyncHandler(async (request, response) => {
  const category = await createLeaveCategory(
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { category } });
});
export const updateLeaveCategoryController = asyncHandler(async (request, response) => {
  const category = await updateLeaveCategory(
    request.params.categoryId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { category } });
});
export const listLeaveRequestsController = asyncHandler(async (request, response) => {
  const result = await listLeaveRequests(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: result });
});
export const createLeaveRequestController = asyncHandler(async (request, response) => {
  const leaveRequest = await createLeaveRequest(
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(201).json({ success: true, data: { leaveRequest } });
});
export const reviewLeaveRequestController = asyncHandler(async (request, response) => {
  const leaveRequest = await reviewLeaveRequest(
    request.params.leaveId,
    request.body,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { leaveRequest } });
});
export const cancelLeaveRequestController = asyncHandler(async (request, response) => {
  const leaveRequest = await cancelLeaveRequest(
    request.params.leaveId,
    request.body.reason,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { leaveRequest } });
});
export const listLeaveBalancesController = asyncHandler(async (request, response) => {
  const balances = await listLeaveBalances(request.validatedQuery, request.user);
  response.status(200).json({ success: true, data: { balances } });
});
export const adjustLeaveBalanceController = asyncHandler(async (request, response) => {
  const balance = await adjustLeaveBalance(request.body, request.user, getRequestContext(request));
  response.status(200).json({ success: true, data: { balance } });
});
