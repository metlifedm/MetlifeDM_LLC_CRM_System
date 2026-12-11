import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const TOKEN_ALGORITHM = 'HS256';

function commonSignOptions(expiresIn) {
  return {
    algorithm: TOKEN_ALGORITHM,
    audience: env.auth.audience,
    issuer: env.auth.issuer,
    expiresIn,
  };
}

function commonVerifyOptions() {
  return {
    algorithms: [TOKEN_ALGORITHM],
    audience: env.auth.audience,
    issuer: env.auth.issuer,
  };
}

function verifyToken(token, secret, expectedType) {
  try {
    const payload = jwt.verify(token, secret, commonVerifyOptions());

    if (payload.type !== expectedType || typeof payload.sub !== 'string') {
      throw new Error('Unexpected token type');
    }

    return payload;
  } catch {
    throw new AppError('Authentication token is invalid or expired', {
      statusCode: 401,
      code: 'INVALID_TOKEN',
    });
  }
}

export function createAccessToken(user) {
  return jwt.sign(
    {
      type: 'access',
      av: user.authVersion ?? 0,
    },
    env.auth.accessSecret,
    {
      ...commonSignOptions(env.auth.accessExpiresIn),
      subject: user.id ?? user._id.toString(),
    },
  );
}

export function createRefreshToken(user, { familyId = randomUUID(), tokenId = randomUUID() } = {}) {
  const token = jwt.sign(
    {
      type: 'refresh',
      family: familyId,
      av: user.authVersion ?? 0,
    },
    env.auth.refreshSecret,
    {
      ...commonSignOptions(env.auth.refreshExpiresIn),
      subject: user.id ?? user._id.toString(),
      jwtid: tokenId,
    },
  );
  const decoded = jwt.decode(token);

  return {
    token,
    tokenHash: hashToken(token),
    tokenId,
    familyId,
    expiresAt: new Date(decoded.exp * 1000),
  };
}

export function verifyAccessToken(token) {
  return verifyToken(token, env.auth.accessSecret, 'access');
}

export function verifyRefreshToken(token) {
  const payload = verifyToken(token, env.auth.refreshSecret, 'refresh');

  if (typeof payload.jti !== 'string' || typeof payload.family !== 'string') {
    throw new AppError('Authentication token is invalid or expired', {
      statusCode: 401,
      code: 'INVALID_TOKEN',
    });
  }

  return payload;
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
