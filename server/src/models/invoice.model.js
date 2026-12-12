import mongoose from 'mongoose';
import { INVOICE_STATUSES } from '../constants/finance.constants.js';

const { Schema } = mongoose;

const invoiceLineSchema = new Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 500 },
    quantity: { type: Number, required: true, min: 0.01, max: 1_000_000 },
    unitPrice: { type: Number, required: true, min: 0, max: 1_000_000_000 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: true },
);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    issueDate: { type: Date, required: true, index: true },
    dueDate: { type: Date, required: true, index: true },
    currency: { type: String, required: true, trim: true, uppercase: true, maxlength: 3 },
    lineItems: { type: [invoiceLineSchema], validate: [(items) => items.length > 0] },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    amountPaid: { type: Number, min: 0, default: 0 },
    balance: { type: Number, min: 0, required: true },
    status: {
      type: String,
      enum: Object.values(INVOICE_STATUSES),
      default: INVOICE_STATUSES.DRAFT,
      required: true,
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 5000 },
    terms: { type: String, trim: true, maxlength: 5000 },
    issuedAt: { type: Date },
    voidedAt: { type: Date },
    voidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

invoiceSchema.index({ department: 1, status: 1, dueDate: 1 });
invoiceSchema.index({ client: 1, issueDate: -1 });
invoiceSchema.index({ project: 1, issueDate: -1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
