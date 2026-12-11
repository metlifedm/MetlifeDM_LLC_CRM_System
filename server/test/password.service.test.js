import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPassword, verifyPassword } from '../src/services/password.service.js';
import { strongPassword } from '../src/validation/auth.schemas.js';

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
