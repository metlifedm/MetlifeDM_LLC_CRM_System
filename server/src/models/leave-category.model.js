import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
      unique: true,
    },
    description: { type: String, trim: true, maxlength: 1000 },
    annualAllowance: { type: Number, min: 0, max: 366, default: 0 },
    carryForwardLimit: { type: Number, min: 0, max: 366, default: 0 },
    minimumNoticeDays: { type: Number, min: 0, max: 365, default: 0 },
    maximumConsecutiveDays: { type: Number, min: 1, max: 366, default: 30 },
    paid: { type: Boolean, default: true },
    active: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const LeaveCategory = mongoose.model('LeaveCategory', leaveCategorySchema);
