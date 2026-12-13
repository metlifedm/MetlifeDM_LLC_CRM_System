import { env } from '../config/env.js';
import { REFRESH_COOKIE_NAME } from '../constants/auth.constants.js';
import {
  bootstrapCeo,
  changePassword,
  login,
  logout,
  logoutAll,
  requestPasswordReset,
  resetPassword,
  rotateRefreshToken,
  toPublicUser,
} from '../services/auth.service.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getRequestContext } from '../utils/request-context.js';

export function buildRefreshCookieOptions(configuration) {
  const crossSiteProductionCookie = configuration.isProduction;
  return {
    httpOnly: true,
    secure: configuration.cookie.secure,
    // The production CRM and API may use different Render/custom domains.
    // Origin validation and CORS protect state-changing requests; SameSite=None
    // keeps the HttpOnly refresh session available across those HTTPS origins.
    sameSite: crossSiteProductionCookie ? 'none' : configuration.cookie.sameSite,
    path: `${configuration.apiPrefix}/auth`,
    // Production sessions stay host-only. This avoids browsers rejecting a
    // metlifedm.com Domain attribute when the API is hosted on onrender.com.
    ...(!crossSiteProductionCookie &&
      configuration.cookie.domain && {
        domain: configuration.cookie.domain,
      }),
    ...(crossSiteProductionCookie && { partitioned: true }),
  };
}

function baseCookieOptions() {
  return buildRefreshCookieOptions(env);
}

function setRefreshCookie(response, token, expiresAt) {
  response.cookie(REFRESH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    expires: expiresAt,
  });
}

function clearRefreshCookie(response) {
  response.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions());
}

function sendAuthenticated(response, result, statusCode = 200) {
  setRefreshCookie(response, result.refreshToken, result.refreshExpiresAt);
  response.status(statusCode).json({
    success: true,
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
}

export const bootstrapController = asyncHandler(async (request, response) => {
  const result = await bootstrapCeo(
    request.body,
    request.get('x-setup-key'),
    getRequestContext(request),
  );
  sendAuthenticated(response, result, 201);
});

export const loginController = asyncHandler(async (request, response) => {
  const result = await login(request.body, getRequestContext(request));
  sendAuthenticated(response, result);
});

export const refreshController = asyncHandler(async (request, response) => {
  const token = request.cookies[REFRESH_COOKIE_NAME];
  if (!token) {
    throw new AppError('Refresh session is required', {
      statusCode: 401,
      code: 'REFRESH_SESSION_REQUIRED',
    });
  }

  try {
    const result = await rotateRefreshToken(token, getRequestContext(request));
    sendAuthenticated(response, result);
  } catch (error) {
    clearRefreshCookie(response);
    throw error;
  }
});

export const logoutController = asyncHandler(async (request, response) => {
  await logout(request.cookies[REFRESH_COOKIE_NAME], request.user?._id, getRequestContext(request));
  clearRefreshCookie(response);
  response.status(200).json({ success: true, data: { message: 'Signed out successfully' } });
});

export const logoutAllController = asyncHandler(async (request, response) => {
  await logoutAll(request.user._id, getRequestContext(request));
  clearRefreshCookie(response);
  response.status(200).json({
    success: true,
    data: { message: 'All sessions have been signed out' },
  });
});

export const meController = asyncHandler(async (request, response) => {
  response.status(200).json({ success: true, data: { user: toPublicUser(request.user) } });
});

export const changePasswordController = asyncHandler(async (request, response) => {
  const result = await changePassword(request.user._id, request.body, getRequestContext(request));
  clearRefreshCookie(response);
  sendAuthenticated(response, result);
});

export const forgotPasswordController = asyncHandler(async (request, response) => {
  await requestPasswordReset(request.body, getRequestContext(request));
  response.status(202).json({
    success: true,
    data: {
      message: 'If an eligible account exists, password reset instructions will be sent.',
    },
  });
});

export const resetPasswordController = asyncHandler(async (request, response) => {
  await resetPassword(request.body, getRequestContext(request));
  clearRefreshCookie(response);
  response.status(200).json({
    success: true,
    data: { message: 'Password reset completed. Sign in with your new password.' },
  });
});
