import mongoose from 'mongoose';
import { ORGANIZATION_STATUSES } from '../constants/organization.constants.js';

const { Schema } = mongoose;

const teamSchema = new Schema(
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
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    supervisor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    status: {
      type: String,
      enum: Object.values(ORGANIZATION_STATUSES),
      default: ORGANIZATION_STATUSES.ACTIVE,
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, optimisticConcurrency: true },
);

teamSchema.index({ department: 1, name: 1, archivedAt: 1 });

export const Team = mongoose.model('Team', teamSchema);
