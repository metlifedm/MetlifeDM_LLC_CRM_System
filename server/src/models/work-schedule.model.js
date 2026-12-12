import mongoose from 'mongoose';
import { WEEKDAYS } from '../constants/hr.constants.js';

const { Schema } = mongoose;

const workScheduleSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    timezone: { type: String, required: true, trim: true, maxlength: 80 },
    workingDays: [{ type: Number, enum: WEEKDAYS }],
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    breakMinutes: { type: Number, min: 0, max: 240, default: 60 },
    graceMinutes: { type: Number, min: 0, max: 180, default: 15 },
    fullDayMinutes: { type: Number, min: 60, max: 1440, default: 480 },
    halfDayMinutes: { type: Number, min: 30, max: 720, default: 240 },
    active: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

workScheduleSchema.index(
  { department: 1, active: 1, archivedAt: 1 },
  { name: 'work_schedule_availability' },
);

export const WorkSchedule = mongoose.model('WorkSchedule', workScheduleSchema);
