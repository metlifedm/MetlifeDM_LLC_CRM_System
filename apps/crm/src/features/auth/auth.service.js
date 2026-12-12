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
  const data = await refreshAccessToken();
  return data.user;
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
