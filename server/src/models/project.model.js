import mongoose from 'mongoose';
import { PROJECT_STATUSES } from '../constants/work.constants.js';

const { Schema } = mongoose;
const milestoneSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  dueDate: Date,
  status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
  completedAt: Date,
});
const projectSchema = new Schema(
  {
    projectNumber: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    serviceCategory: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 5000 },
    objectives: [{ type: String, trim: true, maxlength: 500 }],
    startDate: Date,
    deadline: { type: Date, index: true },
    budget: { type: Number, min: 0, default: 0 },
    currency: { type: String, trim: true, uppercase: true, default: 'USD', maxlength: 3 },
    manager: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    team: { type: Schema.Types.ObjectId, ref: 'Team', index: true },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    milestones: [milestoneSchema],
    progress: { type: Number, min: 0, max: 100, default: 0 },
    status: { type: String, enum: PROJECT_STATUSES, default: 'planning', index: true },
    completedApprovedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    completedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);
projectSchema.index({ manager: 1, status: 1, archivedAt: 1 });
projectSchema.index({ members: 1, status: 1 });
projectSchema.index({ name: 'text', projectNumber: 'text', serviceCategory: 'text' });
export const Project = mongoose.model('Project', projectSchema);
