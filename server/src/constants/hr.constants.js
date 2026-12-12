export const ATTENDANCE_STATUSES = Object.freeze({
  PRESENT: 'present',
  LATE: 'late',
  HALF_DAY: 'half_day',
  ABSENT: 'absent',
  LEAVE: 'leave',
  HOLIDAY: 'holiday',
});

export const ATTENDANCE_SOURCES = Object.freeze({
  SELF_SERVICE: 'self_service',
  MANUAL: 'manual',
  SYSTEM: 'system',
});

export const LEAVE_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
});

export const WEEKDAYS = Object.freeze([0, 1, 2, 3, 4, 5, 6]);
