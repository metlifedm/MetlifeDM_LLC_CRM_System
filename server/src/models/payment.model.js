import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../constants/finance.constants.js';

const { Schema } = mongoose;

const paymentSchema = new Schema(
  {
    paymentNumber: { type: String, required: true, unique: true, index: true },
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    amount: { type: Number, required: true, min: 0.01, max: 1_000_000_000 },
    currency: { type: String, required: true, trim: true, uppercase: true, maxlength: 3 },
    paidAt: { type: Date, required: true, index: true },
    method: { type: String, enum: Object.values(PAYMENT_METHODS), required: true },
    reference: { type: String, trim: true, maxlength: 180 },
    notes: { type: String, trim: true, maxlength: 2000 },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    voidedAt: { type: Date, index: true },
    voidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    voidReason: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

paymentSchema.index({ department: 1, paidAt: -1, voidedAt: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);
