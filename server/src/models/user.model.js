import mongoose from 'mongoose';
import { ALL_PERMISSIONS, USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';

const { Schema } = mongoose;

const permissionOverridesSchema = new Schema(
  {
    grants: [{ type: String, enum: ALL_PERMISSIONS }],
    denials: [{ type: String, enum: ALL_PERMISSIONS }],
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    employeeId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
      maxlength: 40,
    },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.EMPLOYEE,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(USER_STATUSES),
      default: USER_STATUSES.ACTIVE,
      required: true,
      index: true,
    },
    department: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    authorizedDepartments: [{ type: Schema.Types.ObjectId, ref: 'Department' }],
    manager: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    permissionOverrides: { type: permissionOverridesSchema, default: () => ({}) },
    mustChangePassword: { type: Boolean, default: false },
    passwordChangedAt: { type: Date },
    lastLoginAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, select: false },
    authVersion: { type: Number, default: 0, select: false },
    bootstrapMarker: { type: String, unique: true, sparse: true, select: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    archivedAt: { type: Date, index: true },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: {
      virtuals: true,
      transform(document, result) {
        delete result.passwordHash;
        delete result.failedLoginAttempts;
        delete result.lockedUntil;
        delete result.authVersion;
        delete result.bootstrapMarker;
        delete result.__v;
        return result;
      },
    },
  },
);

userSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName} ${this.lastName}`.trim();
});

userSchema.index({ role: 1, status: 1, archivedAt: 1 });
userSchema.index({ department: 1, status: 1, archivedAt: 1 });

export const User = mongoose.model('User', userSchema);
