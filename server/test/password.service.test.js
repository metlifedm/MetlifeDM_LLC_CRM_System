import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PasswordResetToken } from '../src/models/password-reset-token.model.js';
import { hashPassword, verifyPassword } from '../src/services/password.service.js';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  strongPassword,
} from '../src/validation/auth.schemas.js';

test('passwords are bcrypt-hashed and verified', async () => {
  const password = 'A-production-grade!Password9';
  const hash = await hashPassword(password);

  assert.notEqual(hash, password);
  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('Wrong!Password9', hash), false);
});

test('password validation enforces complexity and bcrypt byte limit', () => {
  assert.equal(strongPassword.safeParse('short').success, false);
  assert.equal(strongPassword.safeParse('alllowercasebutlong9!').success, false);
  assert.equal(strongPassword.safeParse('Strong!Password9').success, true);
  assert.equal(strongPassword.safeParse(`Strong!9${'é'.repeat(40)}`).success, false);
});

test('password recovery contracts require a valid email, token, and confirmation', () => {
  assert.equal(
    forgotPasswordSchema.safeParse({ body: { email: 'employee@metlifedm.com' } }).success,
    true,
  );
  assert.equal(forgotPasswordSchema.safeParse({ body: { email: 'invalid' } }).success, false);
  const token = 'a'.repeat(64);
  assert.equal(
    resetPasswordSchema.safeParse({
      body: {
        token,
        newPassword: 'Strong!Password9',
        confirmPassword: 'Strong!Password9',
      },
    }).success,
    true,
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      body: {
        token,
        newPassword: 'Strong!Password9',
        confirmPassword: 'Different!Password9',
      },
    }).success,
    false,
  );
});

test('password recovery persistence hides token hashes and expires records automatically', () => {
  const tokenPath = PasswordResetToken.schema.path('tokenHash');
  const expiryPath = PasswordResetToken.schema.path('expiresAt');
  assert.equal(tokenPath.options.select, false);
  assert.equal(tokenPath.options.unique, true);
  assert.deepEqual(expiryPath.options.index, { expires: 0 });
});
