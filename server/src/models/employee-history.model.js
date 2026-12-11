import mongoose from 'mongoose';

const { Schema } = mongoose;

const employeeHistorySchema = new Schema(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true, maxlength: 80 },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    changes: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

employeeHistorySchema.index({ employee: 1, createdAt: -1 });
employeeHistorySchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany'],
  () => {
    throw new Error('Employee history is immutable');
  },
);

export const EmployeeHistory = mongoose.model('EmployeeHistory', employeeHistorySchema);
