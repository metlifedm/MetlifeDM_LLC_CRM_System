import { apiRequest, refreshAccessToken, setAccessToken } from '../../services/api-client.js';

export async function login(credentials) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: credentials,
    skipAuth: true,
    skipRefresh: true,
  });
  setAccessToken(data.accessToken);
  return data.user;
}

export async function restoreSession() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const data = await refreshAccessToken();
      return data.user;
    } catch (error) {
      const sessionRejected = error?.status === 401 || error?.status === 403;
      if (sessionRejected || attempt === 2) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
  return undefined;
}

export async function logout() {
  try {
    await apiRequest('/auth/logout', { method: 'POST', skipRefresh: true });
  } finally {
    setAccessToken(undefined);
  }
}

export async function changePassword(passwords) {
  const data = await apiRequest('/auth/change-password', {
    method: 'PATCH',
    body: passwords,
  });
  setAccessToken(data.accessToken);
  return data.user;
}

export async function logoutAll() {
  try {
    await apiRequest('/auth/logout-all', { method: 'POST', skipRefresh: true });
  } finally {
    setAccessToken(undefined);
  }
}

export function requestPasswordReset(email) {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email },
    skipAuth: true,
    skipRefresh: true,
  });
}

export function resetPassword(body) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body,
    skipAuth: true,
    skipRefresh: true,
  });
}
