import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/services/token.service.js';

const user = { _id: new mongoose.Types.ObjectId(), authVersion: 4 };

test('access tokens preserve subject and authorization version', () => {
  const token = createAccessToken(user);
  const payload = verifyAccessToken(token);

  assert.equal(payload.sub, user._id.toString());
  assert.equal(payload.av, 4);
  assert.equal(payload.type, 'access');
});

test('refresh tokens contain a unique token and family identifier', () => {
  const first = createRefreshToken(user);
  const second = createRefreshToken(user);
  const payload = verifyRefreshToken(first.token);

  assert.notEqual(first.tokenId, second.tokenId);
  assert.notEqual(first.familyId, second.familyId);
  assert.equal(payload.jti, first.tokenId);
  assert.equal(payload.family, first.familyId);
  assert.equal(first.tokenHash, hashToken(first.token));
  assert.ok(first.expiresAt > new Date());
});

test('access and refresh token types cannot be exchanged', () => {
  const accessToken = createAccessToken(user);
  const refreshToken = createRefreshToken(user).token;

  assert.throws(() => verifyRefreshToken(accessToken), { code: 'INVALID_TOKEN' });
  assert.throws(() => verifyAccessToken(refreshToken), { code: 'INVALID_TOKEN' });
});

test('tampered tokens are rejected', () => {
  const token = createAccessToken(user);
  const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
  assert.throws(() => verifyAccessToken(tampered), { code: 'INVALID_TOKEN' });
});
