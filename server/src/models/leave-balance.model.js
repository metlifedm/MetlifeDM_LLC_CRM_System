import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveBalanceSchema = new Schema(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: Schema.Types.ObjectId, ref: 'LeaveCategory', required: true, index: true },
    year: { type: Number, required: true, min: 2000, max: 2200, index: true },
    entitlement: { type: Number, min: 0, max: 366, required: true },
    carriedForward: { type: Number, min: 0, max: 366, default: 0 },
    adjustment: { type: Number, min: -366, max: 366, default: 0 },
    used: { type: Number, min: 0, max: 732, default: 0 },
    lastAdjustedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    lastAdjustmentReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

leaveBalanceSchema.index({ employee: 1, category: 1, year: 1 }, { unique: true });
leaveBalanceSchema.virtual('available').get(function available() {
  return this.entitlement + this.carriedForward + this.adjustment - this.used;
});
leaveBalanceSchema.set('toJSON', { virtuals: true });

export const LeaveBalance = mongoose.model('LeaveBalance', leaveBalanceSchema);
