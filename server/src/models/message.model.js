import mongoose from 'mongoose';
import { MESSAGE_TYPES } from '../constants/communication.constants.js';

const { Schema } = mongoose;

const readReceiptSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const messageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: Object.values(MESSAGE_TYPES),
      default: MESSAGE_TYPES.TEXT,
      required: true,
    },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    replyTo: { type: Schema.Types.ObjectId, ref: 'Message' },
    readBy: [readReceiptSchema],
    editedAt: { type: Date },
    deletedAt: { type: Date, index: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

messageSchema.index({ conversation: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);
