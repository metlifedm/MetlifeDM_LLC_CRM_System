import mongoose from 'mongoose';
import { CLIENT_STATUSES } from '../constants/work.constants.js';

const { Schema } = mongoose;
const clientSchema = new Schema(
  {
    clientNumber: { type: String, required: true, unique: true, index: true },
    type: { type: String, enum: ['individual', 'company'], default: 'company' },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    companyName: { type: String, trim: true, maxlength: 160 },
    primaryContact: {
      name: { type: String, trim: true, maxlength: 120 },
      email: { type: String, trim: true, lowercase: true, maxlength: 254 },
      phone: { type: String, trim: true, maxlength: 32 },
    },
    address: { type: String, trim: true, maxlength: 500 },
    country: { type: String, trim: true, maxlength: 80 },
    timezone: { type: String, trim: true, maxlength: 80, default: 'America/New_York' },
    services: [{ type: String, trim: true, maxlength: 120 }],
    contract: {
      startDate: Date,
      endDate: Date,
      value: { type: Number, min: 0 },
      status: {
        type: String,
        enum: ['draft', 'active', 'expired', 'terminated'],
        default: 'draft',
      },
    },
    accountManager: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    status: { type: String, enum: CLIENT_STATUSES, default: 'active', index: true },
    notes: { type: String, trim: true, maxlength: 5000 },
    convertedFromLead: { type: Schema.Types.ObjectId, ref: 'Lead' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);
clientSchema.index({ name: 'text', companyName: 'text', 'primaryContact.email': 'text' });
clientSchema.index({ accountManager: 1, status: 1, archivedAt: 1 });
export const Client = mongoose.model('Client', clientSchema);
