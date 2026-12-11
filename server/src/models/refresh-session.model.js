import mongoose from 'mongoose';

const { Schema } = mongoose;

const refreshSessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    tokenId: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    lastUsedAt: { type: Date },
    revokedAt: { type: Date, index: true },
    revokeReason: {
      type: String,
      enum: ['rotated', 'logout', 'logout_all', 'password_changed', 'reuse_detected', 'admin'],
    },
    replacedByTokenId: { type: String },
    ipAddress: { type: String, maxlength: 100 },
    userAgent: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

refreshSessionSchema.index({ user: 1, revokedAt: 1, expiresAt: 1 });
refreshSessionSchema.index({ familyId: 1, revokedAt: 1 });

export const RefreshSession = mongoose.model('RefreshSession', refreshSessionSchema);
