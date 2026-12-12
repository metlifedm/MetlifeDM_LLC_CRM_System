import mongoose from 'mongoose';
import { LEAD_SOURCES, LEAD_STAGES } from '../constants/work.constants.js';

const { Schema } = mongoose;
const noteSchema = new Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

const leadSchema = new Schema(
  {
    leadNumber: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    companyName: { type: String, trim: true, maxlength: 160 },
    contact: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      email: { type: String, trim: true, lowercase: true, maxlength: 254 },
      phone: { type: String, trim: true, maxlength: 32 },
    },
    source: { type: String, enum: LEAD_SOURCES, default: 'other', index: true },
    serviceRequirements: [{ type: String, trim: true, maxlength: 120 }],
    estimatedValue: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: 'USD', maxlength: 3 },
    stage: { type: String, enum: LEAD_STAGES, default: 'new', index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    nextFollowUpAt: { type: Date, index: true },
    proposal: {
      status: {
        type: String,
        enum: ['not_started', 'draft', 'sent', 'accepted', 'rejected'],
        default: 'not_started',
      },
      amount: { type: Number, min: 0 },
      sentAt: { type: Date },
    },
    notes: [noteSchema],
    convertedClient: { type: Schema.Types.ObjectId, ref: 'Client' },
    convertedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);
leadSchema.index({ stage: 1, assignedTo: 1, archivedAt: 1 });
leadSchema.index({
  title: 'text',
  companyName: 'text',
  'contact.name': 'text',
  'contact.email': 'text',
});
export const Lead = mongoose.model('Lead', leadSchema);
