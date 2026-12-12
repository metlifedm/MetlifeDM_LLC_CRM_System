import mongoose from 'mongoose';
import { NOTIFICATION_SECTIONS, NOTIFICATION_TYPES } from '../constants/communication.constants.js';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      default: NOTIFICATION_TYPES.SYSTEM,
      required: true,
      index: true,
    },
    section: {
      type: String,
      enum: Object.values(NOTIFICATION_SECTIONS),
      default: NOTIFICATION_SECTIONS.SYSTEM,
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    link: { type: String, trim: true, maxlength: 500 },
    entityType: { type: String, trim: true, maxlength: 80 },
    entityId: { type: Schema.Types.ObjectId },
    readAt: { type: Date, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, section: 1, readAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
