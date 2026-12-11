import { USER_STATUSES } from '../constants/auth.constants.js';
import { User } from '../models/user.model.js';
import { hasPermission } from '../services/permission.service.js';
import { verifyAccessToken } from '../services/token.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';

function readBearerToken(header) {
  if (!header) return undefined;
  const [scheme, token, extra] = header.trim().split(/\s+/);
  return scheme?.toLowerCase() === 'bearer' && token && !extra ? token : undefined;
}

export const authenticate = asyncHandler(async (request, response, next) => {
  const token = readBearerToken(request.get('authorization'));
  if (!token) {
    throw new AppError('Authentication is required', {
      statusCode: 401,
      code: 'AUTHENTICATION_REQUIRED',
    });
  }

  const payload = verifyAccessToken(token);
  const user = await User.findOne({
    _id: payload.sub,
    status: USER_STATUSES.ACTIVE,
    archivedAt: null,
  }).select('+authVersion');

  if (!user || user.authVersion !== payload.av) {
    throw new AppError('Authentication session is no longer valid', {
      statusCode: 401,
      code: 'SESSION_REVOKED',
    });
  }

  request.user = user;
  request.auth = { tokenPayload: payload };
  next();
});

export function authorize(...requiredPermissions) {
  return function authorizationMiddleware(request, response, next) {
    if (!request.user) {
      return next(
        new AppError('Authentication is required', {
          statusCode: 401,
          code: 'AUTHENTICATION_REQUIRED',
        }),
      );
    }

    const allowed = requiredPermissions.every((permission) =>
      hasPermission(request.user, permission),
    );
    if (!allowed) {
      return next(
        new AppError('You do not have permission to perform this action', {
          statusCode: 403,
          code: 'PERMISSION_DENIED',
        }),
      );
    }

    return next();
  };
}

export function requirePasswordChangeComplete(request, response, next) {
  if (request.user?.mustChangePassword) {
    return next(
      new AppError('You must change your temporary password before continuing', {
        statusCode: 403,
        code: 'PASSWORD_CHANGE_REQUIRED',
      }),
    );
  }
  return next();
}
