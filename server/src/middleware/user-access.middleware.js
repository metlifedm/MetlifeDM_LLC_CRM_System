import { User } from '../models/user.model.js';
import { canReadUser } from '../services/permission.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

export const loadReadableUser = asyncHandler(async (request, response, next) => {
  const targetUser = await User.findOne({ _id: request.params.userId, archivedAt: null });
  if (!targetUser) {
    throw new AppError('User was not found', { statusCode: 404, code: 'USER_NOT_FOUND' });
  }

  if (!canReadUser(request.user, targetUser)) {
    throw new AppError('You do not have permission to access this user', {
      statusCode: 403,
      code: 'RESOURCE_ACCESS_DENIED',
    });
  }

  request.targetUser = targetUser;
  next();
});
