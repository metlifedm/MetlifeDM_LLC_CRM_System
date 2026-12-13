import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEnvironment } from '../src/config/env.js';
import { buildRefreshCookieOptions } from '../src/controllers/auth.controller.js';

const secureProductionEnvironment = {
  ...process.env,
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/metlifedm_crm_test',
  MONGODB_AUTO_INDEX: 'false',
  CLIENT_URL: 'https://crm.metlifedm.com',
  CORS_ORIGINS: 'https://crm.metlifedm.com',
  JWT_ACCESS_SECRET: 'a-secure-production-access-secret-1234567890',
  JWT_REFRESH_SECRET: 'a-different-production-refresh-secret-123456',
  INITIAL_CEO_SETUP_KEY: 'a-private-production-bootstrap-key-123456789',
  COOKIE_SECURE: 'true',
  COOKIE_SAME_SITE: 'lax',
  TRUST_PROXY: '1',
  CLOUDINARY_CLOUD_NAME: 'metlifedm-production',
  CLOUDINARY_API_KEY: '123456789012345',
  CLOUDINARY_API_SECRET: 'cloudinary-production-secret',
  BREVO_API_KEY: 'brevo-production-api-key',
  BREVO_SENDER_EMAIL: 'security@metlifedm.com',
};

function parseProduction(overrides = {}) {
  return parseEnvironment({ ...secureProductionEnvironment, ...overrides });
}

test('secure production environment passes fail-fast validation', () => {
  const result = parseProduction();
  assert.equal(result.NODE_ENV, 'production');
  assert.equal(result.COOKIE_SECURE, true);
});

test('Render services cannot silently run with development cookie security', () => {
  const result = parseEnvironment({
    ...secureProductionEnvironment,
    RENDER: 'true',
    NODE_ENV: 'development',
  });
  assert.equal(result.NODE_ENV, 'production');
});

test('production refresh cookies survive cross-site Render hosting without exposing the token', () => {
  const options = buildRefreshCookieOptions({
    isProduction: true,
    apiPrefix: '/api/v1',
    cookie: { secure: true, sameSite: 'lax', domain: '.metlifedm.com' },
  });
  assert.equal(options.httpOnly, true);
  assert.equal(options.secure, true);
  assert.equal(options.sameSite, 'none');
  assert.equal(options.partitioned, true);
  assert.equal(options.domain, undefined);
  assert.equal(options.path, '/api/v1/auth');
});

test('production environment rejects insecure transport and proxy settings', () => {
  assert.throws(
    () =>
      parseProduction({
        CLIENT_URL: 'http://crm.metlifedm.com',
        CORS_ORIGINS: 'http://crm.metlifedm.com',
        COOKIE_SECURE: 'false',
        TRUST_PROXY: 'false',
      }),
    (error) => {
      assert.match(error.message, /CLIENT_URL must use HTTPS in production/);
      assert.match(error.message, /COOKIE_SECURE must be true in production/);
      assert.match(error.message, /TRUST_PROXY must be a numeric production reverse-proxy/);
      return true;
    },
  );
});

test('production environment rejects placeholder secrets and CORS drift', () => {
  assert.throws(
    () =>
      parseProduction({
        JWT_ACCESS_SECRET: '<unique-random-production-secret-123456789>',
        CORS_ORIGINS: 'https://other.metlifedm.com',
      }),
    (error) => {
      assert.match(error.message, /Production secrets cannot use example or test values/);
      assert.match(error.message, /CORS_ORIGINS must include the production CLIENT_URL origin/);
      return true;
    },
  );
});

test('production environment requires document storage and recovery email providers', () => {
  assert.throws(
    () =>
      parseProduction({
        CLOUDINARY_CLOUD_NAME: '',
        CLOUDINARY_API_KEY: '',
        CLOUDINARY_API_SECRET: '',
        BREVO_API_KEY: '',
        BREVO_SENDER_EMAIL: '',
      }),
    (error) => {
      assert.match(error.message, /Cloudinary credentials are required in production/);
      assert.match(
        error.message,
        /Brevo credentials are required for production password recovery/,
      );
      return true;
    },
  );
});
