import mongoose from 'mongoose';
import { ORGANIZATION_STATUSES } from '../constants/organization.constants.js';

const { Schema } = mongoose;

const designationSchema = new Schema(
  {
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    level: { type: Number, min: 1, max: 100, default: 1 },
    status: {
      type: String,
      enum: Object.values(ORGANIZATION_STATUSES),
      default: ORGANIZATION_STATUSES.ACTIVE,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true },
);

designationSchema.index({ department: 1, code: 1 }, { unique: true });

export const Designation = mongoose.model('Designation', designationSchema);
