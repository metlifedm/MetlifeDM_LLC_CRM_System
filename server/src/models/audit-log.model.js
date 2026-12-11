import mongoose from 'mongoose';

const { Schema } = mongoose;

const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    action: { type: String, required: true, index: true, maxlength: 120 },
    targetType: { type: String, maxlength: 80 },
    targetId: { type: Schema.Types.ObjectId },
    outcome: { type: String, enum: ['success', 'failure'], default: 'success', index: true },
    ipAddress: { type: String, maxlength: 100 },
    userAgent: { type: String, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, strict: true },
);

auditLogSchema.index({ createdAt: -1, action: 1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

auditLogSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany'],
  () => {
    throw new Error('Audit logs are immutable');
  },
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
