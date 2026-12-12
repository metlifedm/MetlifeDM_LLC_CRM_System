import { clientEnv } from '../config/env.js';

let accessToken;
let refreshPromise;
const tokenListeners = new Set();

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setAccessToken(token) {
  const nextToken = token || undefined;
  if (accessToken === nextToken) return;
  accessToken = nextToken;
  tokenListeners.forEach((listener) => listener(accessToken));
}

export function getAccessToken() {
  return accessToken;
}

export function subscribeAccessToken(listener) {
  tokenListeners.add(listener);
  return () => tokenListeners.delete(listener);
}

async function parseResponse(response) {
  const contentType = response.headers.get('content-type');
  return contentType?.includes('application/json') ? response.json() : undefined;
}

async function request(path, options = {}, allowRefresh = true) {
  const { skipAuth, skipRefresh, ...requestOptions } = options;
  const headers = new Headers(requestOptions.headers);
  if (requestOptions.body && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  if (accessToken && !skipAuth) headers.set('Authorization', `Bearer ${accessToken}`);

  const response = await fetch(`${clientEnv.apiBaseUrl}${path}`, {
    ...requestOptions,
    headers,
    credentials: 'include',
    body:
      requestOptions.body && typeof requestOptions.body !== 'string'
        ? JSON.stringify(requestOptions.body)
        : requestOptions.body,
  });
  const payload = await parseResponse(response);

  if (response.status === 401 && allowRefresh && !skipRefresh) {
    const refreshed = await refreshAccessToken().catch(() => false);
    if (refreshed) return request(path, options, false);
  }

  if (!response.ok) {
    throw new ApiError(payload?.error?.message || 'The request could not be completed', {
      status: response.status,
      code: payload?.error?.code,
      details: payload?.error?.details,
    });
  }

  return payload?.data;
}

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = request(
      '/auth/refresh',
      { method: 'POST', skipAuth: true, skipRefresh: true },
      false,
    )
      .then((data) => {
        setAccessToken(data.accessToken);
        return data;
      })
      .catch((error) => {
        setAccessToken(undefined);
        throw error;
      })
      .finally(() => {
        refreshPromise = undefined;
      });
  }

  return refreshPromise;
}

export function apiRequest(path, options) {
  return request(path, options);
}
