import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const REQUEST_ID = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{7,127}$/;
const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function assignRequestId(request, response, next) {
  const supplied = request.get('x-request-id');
  request.id = supplied && REQUEST_ID.test(supplied) ? supplied : randomUUID();
  response.setHeader('X-Request-Id', request.id);
  next();
}

export function enforceTrustedOrigin(request, response, next) {
  if (SAFE_METHODS.has(request.method)) return next();
  const origin = request.get('origin');
  const fetchSite = request.get('sec-fetch-site');
  if (!origin && fetchSite !== 'cross-site') return next();
  if (env.corsOrigins.includes(origin)) return next();
  return next(
    new AppError('Request origin is not allowed', {
      statusCode: 403,
      code: 'UNTRUSTED_REQUEST_ORIGIN',
    }),
  );
}

function findUnsafeKey(value, depth = 0, visited = new WeakSet()) {
  if (!value || typeof value !== 'object' || Buffer.isBuffer(value)) return undefined;
  if (depth > 20) return '[maximum-depth]';
  if (visited.has(value)) return undefined;
  visited.add(value);
  for (const [key, child] of Object.entries(value)) {
    if (BLOCKED_KEYS.has(key) || key.startsWith('$') || key.includes('.')) return key;
    const nested = findUnsafeKey(child, depth + 1, visited);
    if (nested) return nested;
  }
  return undefined;
}

export function rejectUnsafeInput(request, response, next) {
  const unsafeKey =
    findUnsafeKey(request.body) ?? findUnsafeKey(request.query) ?? findUnsafeKey(request.params);
  if (!unsafeKey) return next();
  return next(
    new AppError('Request contains a prohibited object key', {
      statusCode: 400,
      code: 'UNSAFE_REQUEST_INPUT',
      details: [{ field: unsafeKey, message: 'This object key is not allowed' }],
    }),
  );
}

export function preventSensitiveCaching(request, response, next) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Pragma', 'no-cache');
  response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  response.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(), payment=()');
  next();
}

export const securityInternals = { findUnsafeKey };
