import mongoose from 'mongoose';
import { CONVERSATION_TYPES } from '../constants/communication.constants.js';

const { Schema } = mongoose;

const participantStateSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    joinedAt: { type: Date, default: Date.now },
    lastReadAt: { type: Date },
    unreadCount: { type: Number, min: 0, default: 0 },
    muted: { type: Boolean, default: false },
    archivedAt: { type: Date },
  },
  { _id: false },
);

const conversationSchema = new Schema(
  {
    type: {
      type: String,
      enum: Object.values(CONVERSATION_TYPES),
      required: true,
      index: true,
    },
    title: { type: String, trim: true, maxlength: 160 },
    participants: { type: [participantStateSchema], validate: [(items) => items.length >= 2] },
    admins: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    directKey: { type: String, unique: true, sparse: true, select: false },
    project: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    team: { type: Schema.Types.ObjectId, ref: 'Team', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, trim: true, maxlength: 160 },
    archivedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

conversationSchema.index({ 'participants.user': 1, lastMessageAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
