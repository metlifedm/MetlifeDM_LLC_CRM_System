import { USER_ROLES, USER_STATUSES } from '../constants/auth.constants.js';
import { RefreshSession } from '../models/refresh-session.model.js';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';
import { recordAuditEvent } from './audit.service.js';
import { toPublicUser } from './auth.service.js';
import { hashPassword } from './password.service.js';

export async function createUserAccount(input, actor, context) {
  try {
    const user = await User.create({
      employeeId: input.employeeId,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email.trim().toLowerCase(),
      passwordHash: await hashPassword(input.temporaryPassword),
      role: input.role,
      status: USER_STATUSES.ACTIVE,
      department: input.department,
      authorizedDepartments: input.authorizedDepartments,
      manager: input.manager,
      mustChangePassword: true,
      createdBy: actor._id,
    });

    await recordAuditEvent({
      actor: actor._id,
      action: 'user.created',
      targetType: 'User',
      targetId: user._id,
      metadata: { role: user.role },
      ...context,
    });
    return toPublicUser(user);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('A user with that email or employee ID already exists', {
        statusCode: 409,
        code: 'USER_ALREADY_EXISTS',
      });
    }
    throw error;
  }
}

export async function updateUserRole(userId, role, actor, context) {
  if (actor._id.toString() === userId) {
    throw new AppError('You cannot change your own role', {
      statusCode: 400,
      code: 'SELF_ROLE_CHANGE_DENIED',
    });
  }

  const user = await User.findOne({ _id: userId, archivedAt: null }).select('+authVersion');
  if (!user) {
    throw new AppError('User was not found', { statusCode: 404, code: 'USER_NOT_FOUND' });
  }

  if (user.role === USER_ROLES.CEO && role !== USER_ROLES.CEO) {
    const ceoCount = await User.countDocuments({
      role: USER_ROLES.CEO,
      status: USER_STATUSES.ACTIVE,
      archivedAt: null,
    });
    if (ceoCount <= 1) {
      throw new AppError('The final active CEO role cannot be removed', {
        statusCode: 409,
        code: 'LAST_CEO_REQUIRED',
      });
    }
  }

  const previousRole = user.role;
  user.role = role;
  user.authVersion += 1;
  await user.save();
  await RefreshSession.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: 'admin' } },
  );
  await recordAuditEvent({
    actor: actor._id,
    action: 'user.role.changed',
    targetType: 'User',
    targetId: user._id,
    metadata: { previousRole, newRole: role },
    ...context,
  });

  return toPublicUser(user);
}
