import mongoose from 'mongoose';
import { CONTRIBUTION_CATEGORIES } from '../constants/work.constants.js';

const { Schema } = mongoose;

const projectContributionSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    contributor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    minutes: { type: Number, required: true, min: 1, max: 1440 },
    category: {
      type: String,
      enum: CONTRIBUTION_CATEGORIES,
      default: 'other',
      index: true,
    },
    summary: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
    details: { type: String, trim: true, maxlength: 4000 },
  },
  { timestamps: true, optimisticConcurrency: true },
);

projectContributionSchema.index({ project: 1, workDate: -1, createdAt: -1 });
projectContributionSchema.index({ contributor: 1, workDate: -1 });

export const ProjectContribution = mongoose.model('ProjectContribution', projectContributionSchema);
