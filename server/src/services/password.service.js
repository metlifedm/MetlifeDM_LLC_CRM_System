import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

const DUMMY_PASSWORD = 'not-a-real-user-password-4f4519e5';
const dummyHashPromise = bcrypt.hash(DUMMY_PASSWORD, env.auth.bcryptRounds);

export function hashPassword(password) {
  return bcrypt.hash(password, env.auth.bcryptRounds);
}

export function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export async function performDummyPasswordCheck(password) {
  const dummyHash = await dummyHashPromise;
  await bcrypt.compare(password, dummyHash);
}
