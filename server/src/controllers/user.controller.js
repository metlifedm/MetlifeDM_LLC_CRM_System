import { toPublicUser } from '../services/auth.service.js';
import { createUserAccount, updateUserRole } from '../services/user.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export const createUserController = asyncHandler(async (request, response) => {
  const user = await createUserAccount(request.body, request.user, getRequestContext(request));
  response.status(201).json({ success: true, data: { user } });
});

export const getUserController = asyncHandler(async (request, response) => {
  response.status(200).json({
    success: true,
    data: { user: toPublicUser(request.targetUser) },
  });
});

export const updateUserRoleController = asyncHandler(async (request, response) => {
  const user = await updateUserRole(
    request.params.userId,
    request.body.role,
    request.user,
    getRequestContext(request),
  );
  response.status(200).json({ success: true, data: { user } });
});
