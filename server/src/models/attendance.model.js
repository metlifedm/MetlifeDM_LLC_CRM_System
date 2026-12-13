import mongoose from 'mongoose';
import { ATTENDANCE_SOURCES, ATTENDANCE_STATUSES } from '../constants/hr.constants.js';

const { Schema } = mongoose;

const intervalSchema = new Schema(
  {
    startedAt: { type: Date, required: true },
    endedAt: { type: Date },
    durationSeconds: { type: Number, min: 0, max: 86_400, default: 0 },
  },
  { _id: true },
);

const attendanceSchema = new Schema(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    schedule: { type: Schema.Types.ObjectId, ref: 'WorkSchedule' },
    workDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    checkInAt: { type: Date },
    checkOutAt: { type: Date },
    intervals: { type: [intervalSchema], default: [] },
    intervalSeconds: { type: Number, min: 0, max: 86_400, default: 0 },
    workedMinutes: { type: Number, min: 0, max: 2880, default: 0 },
    regularMinutes: { type: Number, min: 0, max: 2880, default: 0 },
    overtimeMinutes: { type: Number, min: 0, max: 2880, default: 0, index: true },
    status: {
      type: String,
      enum: Object.values(ATTENDANCE_STATUSES),
      required: true,
      default: ATTENDANCE_STATUSES.PRESENT,
      index: true,
    },
    source: {
      type: String,
      enum: Object.values(ATTENDANCE_SOURCES),
      default: ATTENDANCE_SOURCES.SELF_SERVICE,
    },
    note: { type: String, trim: true, maxlength: 1000 },
    adjustmentReason: { type: String, trim: true, maxlength: 1000 },
    adjustedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    calculationVersion: { type: Number, min: 1, default: 2 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

attendanceSchema.index({ employee: 1, workDate: 1 }, { unique: true });
attendanceSchema.index({ department: 1, workDate: -1, status: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
