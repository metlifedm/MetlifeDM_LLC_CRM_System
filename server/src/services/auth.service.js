import { randomBytes, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { PasswordResetToken } from '../models/password-reset-token.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { sendNotificationEmail } from './email.service.js';
import { hashPassword, performDummyPasswordCheck, verifyPassword } from './password.service.js';
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyRefreshToken,
} from './token.service.js';

const INVALID_CREDENTIALS = new AppError('Invalid email or password', {
  statusCode: 401,
  code: 'INVALID_CREDENTIALS',
});

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

export function toPublicUser(user) {
  const source = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  const id = source.id ?? source._id?.toString();

  return {
    id,
    employeeId: source.employeeId,
    firstName: source.firstName,
    lastName: source.lastName,
    fullName: source.fullName ?? `${source.firstName} ${source.lastName}`.trim(),
    email: source.email,
    role: source.role,
    status: source.status,
    department: source.department,
    designation: source.designation,
    primaryTeam: source.primaryTeam,
    teams: source.teams ?? [],
    authorizedDepartments: source.authorizedDepartments ?? [],
    manager: source.manager,
    jobTitle: source.jobTitle,
    phone: source.phone,
    personalEmail: source.personalEmail,
    joiningDate: source.joiningDate,
    employmentStatus: source.employmentStatus,
    employmentType: source.employmentType,
    workLocation: source.workLocation,
    skills: source.skills ?? [],
    address: source.address,
    emergencyContact: source.emergencyContact,
    avatar: source.avatar?.url ? { url: source.avatar.url } : undefined,
    mustChangePassword: source.mustChangePassword,
    lastLoginAt: source.lastLoginAt,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}

function setupKeyMatches(candidate) {
  const actual = Buffer.from(env.auth.initialCeoSetupKey);
  const supplied = Buffer.from(candidate ?? '');
  return actual.length === supplied.length && timingSafeEqual(actual, supplied);
}

async function enforceSessionLimit(userId) {
  const excessSessions = await RefreshSession.find({
    user: userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .skip(env.auth.maxActiveSessions)
    .select('_id');

  if (excessSessions.length > 0) {
    await RefreshSession.updateMany(
      { _id: { $in: excessSessions.map((session) => session._id) } },
      { $set: { revokedAt: new Date(), revokeReason: 'admin' } },
    );
  }
}

async function persistRefreshSession(user, refresh, context) {
  await RefreshSession.create({
    user: user._id,
    tokenHash: refresh.tokenHash,
    tokenId: refresh.tokenId,
    familyId: refresh.familyId,
    expiresAt: refresh.expiresAt,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
  await enforceSessionLimit(user._id);
}

async function issueTokenPair(user, context, options) {
  const refresh = createRefreshToken(user, options);
  await persistRefreshSession(user, refresh, context);

  return {
    accessToken: createAccessToken(user),
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
  };
}

async function revokeFamily(familyId, reason = 'reuse_detected') {
  await RefreshSession.updateMany(
    { familyId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: reason } },
  );
}

export async function bootstrapCeo(input, setupKey, context) {
  if (!setupKeyMatches(setupKey)) {
    throw new AppError('Initial setup is not authorized', {
      statusCode: 403,
      code: 'INVALID_SETUP_KEY',
    });
  }

  if (await User.exists({ archivedAt: null })) {
    throw new AppError('Initial setup has already been completed', {
      statusCode: 409,
      code: 'SETUP_ALREADY_COMPLETED',
    });
  }

  try {
    const user = await User.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: normalizeEmail(input.email),
      passwordHash: await hashPassword(input.password),
      role: USER_ROLES.CEO,
      status: USER_STATUSES.ACTIVE,
      bootstrapMarker: 'initial-ceo',
      passwordChangedAt: new Date(),
    });
    const tokens = await issueTokenPair(user, context);

    await recordAuditEvent({
      actor: user._id,
      action: 'auth.bootstrap.completed',
      targetType: 'User',
      targetId: user._id,
      ...context,
    });

    return { user: toPublicUser(user), ...tokens };
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('Initial setup has already been completed', {
        statusCode: 409,
        code: 'SETUP_ALREADY_COMPLETED',
      });
    }
    throw error;
  }
}

export async function login(input, context) {
  const email = normalizeEmail(input.email);
  const user = await User.findOne({ email, archivedAt: null }).select(
    '+passwordHash +failedLoginAttempts +lockedUntil +authVersion',
  );

  if (!user) {
    await performDummyPasswordCheck(input.password);
    await recordAuditEvent({ action: 'auth.login.failed', outcome: 'failure', ...context });
    throw INVALID_CREDENTIALS;
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await performDummyPasswordCheck(input.password);
    await recordAuditEvent({
      actor: user._id,
      action: 'auth.login.blocked',
      outcome: 'failure',
      targetType: 'User',
      targetId: user._id,
      ...context,
    });
    throw INVALID_CREDENTIALS;
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    const failedAttempts = (user.failedLoginAttempts ?? 0) + 1;
    const update = { failedLoginAttempts: failedAttempts };
    if (failedAttempts >= env.auth.loginMaxAttempts) {
      update.lockedUntil = new Date(Date.now() + env.auth.loginLockMinutes * 60_000);
      update.failedLoginAttempts = 0;
    }
    await User.updateOne({ _id: user._id }, { $set: update });
    await recordAuditEvent({
      actor: user._id,
      action: 'auth.login.failed',
      outcome: 'failure',
      targetType: 'User',
      targetId: user._id,
      ...context,
    });
    throw INVALID_CREDENTIALS;
  }

  if (user.status !== USER_STATUSES.ACTIVE) {
    throw new AppError('This account is not available', {
      statusCode: 403,
      code: 'ACCOUNT_UNAVAILABLE',
    });
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokenPair(user, context);
  await recordAuditEvent({
    actor: user._id,
    action: 'auth.login.succeeded',
    targetType: 'User',
    targetId: user._id,
    ...context,
  });

  return { user: toPublicUser(user), ...tokens };
}

export async function rotateRefreshToken(token, context) {
  const payload = verifyRefreshToken(token);
  const tokenHash = hashToken(token);
  const session = await RefreshSession.findOne({ tokenHash }).select('+tokenHash');

  if (!session) {
    throw new AppError('Refresh session is invalid', {
      statusCode: 401,
      code: 'INVALID_REFRESH_SESSION',
    });
  }

  if (
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    session.tokenId !== payload.jti ||
    session.familyId !== payload.family
  ) {
    await revokeFamily(session.familyId);
    throw new AppError('Refresh token reuse was detected. Please sign in again.', {
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
  }

  const user = await User.findOne({
    _id: session.user,
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
  }).select('+authVersion');

  if (!user || payload.av !== user.authVersion) {
    await revokeFamily(session.familyId, 'admin');
    throw new AppError('Refresh session is no longer valid', {
      statusCode: 401,
      code: 'SESSION_REVOKED',
    });
  }

  const nextRefresh = createRefreshToken(user, { familyId: session.familyId });
  const consumed = await RefreshSession.findOneAndUpdate(
    { _id: session._id, revokedAt: null, expiresAt: { $gt: new Date() } },
    {
      $set: {
        revokedAt: new Date(),
        revokeReason: 'rotated',
        replacedByTokenId: nextRefresh.tokenId,
        lastUsedAt: new Date(),
      },
    },
  );

  if (!consumed) {
    await revokeFamily(session.familyId);
    throw new AppError('Refresh token reuse was detected. Please sign in again.', {
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
  }

  try {
    await persistRefreshSession(user, nextRefresh, context);
  } catch (error) {
    await revokeFamily(session.familyId, 'admin');
    throw error;
  }

  return {
    user: toPublicUser(user),
    accessToken: createAccessToken(user),
    refreshToken: nextRefresh.token,
    refreshExpiresAt: nextRefresh.expiresAt,
  };
}

export async function logout(token, actorId, context) {
  if (token) {
    await RefreshSession.updateOne(
      { tokenHash: hashToken(token), revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'logout' } },
    );
  }
  await recordAuditEvent({ actor: actorId, action: 'auth.logout', ...context });
}

export async function logoutAll(userId, context) {
  await Promise.all([
    RefreshSession.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokeReason: 'logout_all' } },
    ),
    User.updateOne({ _id: userId }, { $inc: { authVersion: 1 } }),
  ]);
  await recordAuditEvent({ actor: userId, action: 'auth.logout_all', ...context });
}

export async function changePassword(userId, input, context) {
  const user = await User.findById(userId).select('+passwordHash +authVersion');
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new AppError('Current password is incorrect', {
      statusCode: 400,
      code: 'CURRENT_PASSWORD_INCORRECT',
    });
  }

  if (await verifyPassword(input.newPassword, user.passwordHash)) {
    throw new AppError('New password must be different from the current password', {
      statusCode: 400,
      code: 'PASSWORD_UNCHANGED',
    });
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  user.authVersion += 1;
  await user.save();
  await RefreshSession.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'password_changed' } },
  );

  const tokens = await issueTokenPair(user, context);
  await recordAuditEvent({
    actor: user._id,
    action: 'auth.password.changed',
    targetType: 'User',
    targetId: user._id,
    ...context,
  });

  return { user: toPublicUser(user), ...tokens };
}

export async function requestPasswordReset(input, context) {
  const user = await User.findOne({
    email: normalizeEmail(input.email),
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
  });
  await performDummyPasswordCheck(input.email);
  if (!user) {
    await recordAuditEvent({
      action: 'auth.password_reset.requested',
      outcome: 'success',
      ...context,
    });
    return;
  }

  const recentRequest = await PasswordResetToken.exists({
    user: user._id,
    createdAt: {
      $gt: new Date(Date.now() - env.auth.passwordResetCooldownMinutes * 60_000),
    },
  });
  if (recentRequest) {
    await recordAuditEvent({
      actor: user._id,
      action: 'auth.password_reset.requested',
      targetType: 'User',
      targetId: user._id,
      metadata: { throttled: true },
      ...context,
    });
    return;
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + env.auth.passwordResetExpiresMinutes * 60_000);
  await PasswordResetToken.updateMany(
    { user: user._id, usedAt: null },
    { $set: { usedAt: new Date() } },
  );
  const resetRecord = await PasswordResetToken.create({
    user: user._id,
    tokenHash,
    expiresAt,
    requestedFromIp: context.ipAddress,
  });
  const resetUrl = new URL('/reset-password', env.clientUrl);
  resetUrl.hash = new URLSearchParams({ token }).toString();
  await recordAuditEvent({
    actor: user._id,
    action: 'auth.password_reset.requested',
    targetType: 'User',
    targetId: user._id,
    metadata: { deliveryScheduled: true },
    ...context,
  });
  void (async () => {
    const delivered = await sendNotificationEmail(
      [{ email: user.email, name: user.fullName }],
      'Reset your MetlifeDM CRM password',
      `A password reset was requested for your account. Open this link within ${env.auth.passwordResetExpiresMinutes} minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this message.`,
    );
    if (!delivered) await PasswordResetToken.deleteOne({ _id: resetRecord._id });
    await recordAuditEvent({
      actor: user._id,
      action: 'auth.password_reset.delivery',
      targetType: 'User',
      targetId: user._id,
      outcome: delivered ? 'success' : 'failure',
      metadata: { delivered },
      ...context,
    });
  })().catch((error) => {
    logger.error({ err: error, userId: user._id }, 'Password reset delivery task failed');
  });
}

export async function resetPassword(input, context) {
  const session = await mongoose.startSession();
  let user;
  try {
    await session.withTransaction(async () => {
      const resetRecord = await PasswordResetToken.findOneAndUpdate(
        {
          tokenHash: hashToken(input.token),
          usedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { usedAt: new Date() } },
        { new: false, session },
      ).select('+tokenHash');
      if (!resetRecord)
        throw new AppError('Password reset link is invalid or expired', {
          statusCode: 400,
          code: 'INVALID_PASSWORD_RESET_TOKEN',
        });
      user = await User.findOne({
        _id: resetRecord.user,
        status: USER_STATUSES.ACTIVE,
        archivedAt: null,
      })
        .select('+passwordHash +authVersion')
        .session(session);
      if (!user)
        throw new AppError('Password reset link is invalid or expired', {
          statusCode: 400,
          code: 'INVALID_PASSWORD_RESET_TOKEN',
        });
      if (await verifyPassword(input.newPassword, user.passwordHash))
        throw new AppError('New password must be different from the current password', {
          statusCode: 400,
          code: 'PASSWORD_UNCHANGED',
        });
      user.passwordHash = await hashPassword(input.newPassword);
      user.passwordChangedAt = new Date();
      user.mustChangePassword = false;
      user.authVersion += 1;
      await user.save({ session });
      await RefreshSession.updateMany(
        { user: user._id, revokedAt: null },
        { $set: { revokedAt: new Date(), revokeReason: 'password_changed' } },
        { session },
      );
      await PasswordResetToken.updateMany(
        { user: user._id, usedAt: null },
        { $set: { usedAt: new Date() } },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
  await recordAuditEvent({
    actor: user._id,
    action: 'auth.password_reset.completed',
    targetType: 'User',
    targetId: user._id,
    ...context,
  });
}
