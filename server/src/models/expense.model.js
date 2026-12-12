import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from '../constants/finance.constants.js';

const { Schema } = mongoose;

const expenseSchema = new Schema(
  {
    expenseNumber: { type: String, required: true, unique: true, index: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true, index: true },
    merchant: { type: String, required: true, trim: true, maxlength: 180 },
    expenseDate: { type: Date, required: true, index: true },
    amount: { type: Number, required: true, min: 0.01, max: 1_000_000_000 },
    currency: { type: String, required: true, trim: true, uppercase: true, maxlength: 3 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    receiptDocument: { type: Schema.Types.ObjectId, ref: 'Document' },
    status: {
      type: String,
      enum: Object.values(EXPENSE_STATUSES),
      default: EXPENSE_STATUSES.PENDING,
      required: true,
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 1000 },
    reimbursedAt: { type: Date },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

expenseSchema.index({ department: 1, status: 1, expenseDate: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
