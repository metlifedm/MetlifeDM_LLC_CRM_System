import mongoose from 'mongoose';
import { LEAVE_STATUSES } from '../constants/hr.constants.js';

const { Schema } = mongoose;

const leaveRequestSchema = new Schema(
  {
    requestNumber: { type: String, required: true, unique: true, index: true },
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    category: { type: Schema.Types.ObjectId, ref: 'LeaveCategory', required: true, index: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 0.5, max: 366 },
    reason: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: Object.values(LEAVE_STATUSES),
      default: LEAVE_STATUSES.PENDING,
      required: true,
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 1000 },
    cancelledAt: { type: Date },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancellationReason: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

leaveRequestSchema.index({ employee: 1, status: 1, startDate: -1 });
leaveRequestSchema.index({ department: 1, status: 1, startDate: -1 });

export const LeaveRequest = mongoose.model('LeaveRequest', leaveRequestSchema);
