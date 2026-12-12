import mongoose from 'mongoose';
import { PAYROLL_STATUSES } from '../constants/finance.constants.js';

const { Schema } = mongoose;
const componentSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 120 },
    amount: { type: Number, required: true, min: 0, max: 1_000_000_000 },
  },
  { _id: true },
);

const payrollRecordSchema = new Schema(
  {
    payrollNumber: { type: String, required: true, unique: true, index: true },
    employee: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    period: { type: String, required: true, match: /^\d{4}-\d{2}$/, index: true },
    currency: { type: String, required: true, trim: true, uppercase: true, maxlength: 3 },
    baseSalary: { type: Number, required: true, min: 0, max: 1_000_000_000 },
    allowances: [componentSchema],
    deductions: [componentSchema],
    grossPay: { type: Number, required: true, min: 0 },
    totalDeductions: { type: Number, required: true, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: Object.values(PAYROLL_STATUSES),
      default: PAYROLL_STATUSES.DRAFT,
      required: true,
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 2000 },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    paidAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

payrollRecordSchema.index({ employee: 1, period: 1 }, { unique: true });

export const PayrollRecord = mongoose.model('PayrollRecord', payrollRecordSchema);
