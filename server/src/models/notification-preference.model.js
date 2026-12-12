import mongoose from 'mongoose';

const { Schema } = mongoose;

const channelSchema = new Schema(
  {
    messages: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    tasks: { type: Boolean, default: true },
    leave: { type: Boolean, default: true },
    projects: { type: Boolean, default: true },
    finance: { type: Boolean, default: true },
    system: { type: Boolean, default: true },
  },
  { _id: false },
);

const emailChannelSchema = new Schema(
  {
    messages: { type: Boolean, default: false },
    announcements: { type: Boolean, default: false },
    tasks: { type: Boolean, default: false },
    leave: { type: Boolean, default: false },
    projects: { type: Boolean, default: false },
    finance: { type: Boolean, default: false },
    system: { type: Boolean, default: false },
  },
  { _id: false },
);

const notificationPreferenceSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    inApp: { type: channelSchema, default: () => ({}) },
    email: { type: emailChannelSchema, default: () => ({}) },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const NotificationPreference = mongoose.model(
  'NotificationPreference',
  notificationPreferenceSchema,
);
