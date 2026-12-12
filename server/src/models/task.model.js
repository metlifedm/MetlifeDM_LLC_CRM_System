import mongoose from 'mongoose';
import { TASK_PRIORITIES, TASK_STATUSES } from '../constants/work.constants.js';

const { Schema } = mongoose;
const checklistSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 300 },
  completed: { type: Boolean, default: false },
});
const commentSchema = new Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);
const timeEntrySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  minutes: { type: Number, required: true, min: 1, max: 1440 },
  note: { type: String, trim: true, maxlength: 500 },
  date: { type: Date, default: Date.now },
});
const activitySchema = new Schema(
  {
    action: { type: String, required: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    details: Schema.Types.Mixed,
  },
  { timestamps: true },
);
const taskSchema = new Schema(
  {
    taskNumber: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    description: { type: String, trim: true, maxlength: 8000 },
    assignedTo: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    reviewer: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium', index: true },
    startDate: Date,
    deadline: { type: Date, index: true },
    status: { type: String, enum: TASK_STATUSES, default: 'todo', index: true },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    checklist: [checklistSchema],
    comments: [commentSchema],
    timeEntries: [timeEntrySchema],
    activities: [activitySchema],
    submittedAt: Date,
    reviewedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);
taskSchema.index({ project: 1, status: 1, deadline: 1 });
taskSchema.index({ assignedTo: 1, status: 1, deadline: 1 });
taskSchema.index({ title: 'text', taskNumber: 'text' });
export const Task = mongoose.model('Task', taskSchema);
