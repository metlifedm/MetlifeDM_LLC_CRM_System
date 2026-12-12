import mongoose from 'mongoose';
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_PRIORITIES,
} from '../constants/communication.constants.js';
import { USER_ROLES } from '../constants/auth.constants.js';

const { Schema } = mongoose;

const announcementReadSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const announcementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, required: true, trim: true, maxlength: 10_000 },
    audience: {
      type: String,
      enum: Object.values(ANNOUNCEMENT_AUDIENCES),
      required: true,
      index: true,
    },
    departments: [{ type: Schema.Types.ObjectId, ref: 'Department' }],
    teams: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    roles: [{ type: String, enum: Object.values(USER_ROLES) }],
    priority: {
      type: String,
      enum: Object.values(ANNOUNCEMENT_PRIORITIES),
      default: ANNOUNCEMENT_PRIORITIES.NORMAL,
      index: true,
    },
    pinned: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    readBy: [announcementReadSchema],
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

announcementSchema.index({ publishedAt: -1, priority: 1, archivedAt: 1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
