import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { securityInternals } from '../src/middleware/security.middleware.js';
import { socketInternals } from '../src/services/socket.service.js';

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

async function json(response) {
  return { response, body: await response.json() };
}

test('API liveness includes hardened security and correlation headers', async () => {
  const requestId = 'security-test-request-1234';
  const response = await fetch(`${baseUrl}/api/v1/health/live`, {
    headers: { 'x-request-id': requestId },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-request-id'), requestId);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal(response.headers.get('x-powered-by'), null);
});

test('unsafe browser origins are rejected before state-changing routes', async () => {
  const { response, body } = await json(
    await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Origin: 'https://attacker.example' },
    }),
  );
  assert.equal(response.status, 403);
  assert.equal(body.error.code, 'UNTRUSTED_REQUEST_ORIGIN');
  assert.ok(body.error.requestId);

  const fetchMetadataResponse = await fetch(`${baseUrl}/api/v1/auth/logout`, {
    method: 'POST',
    headers: { 'Sec-Fetch-Site': 'cross-site' },
  });
  assert.equal(fetchMetadataResponse.status, 403);
  assert.equal(socketInternals.isRealtimeOriginAllowed('http://localhost:5173'), true);
  assert.equal(socketInternals.isRealtimeOriginAllowed('https://attacker.example'), false);
});

test('operator and prototype-pollution keys are rejected', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email":"person@example.com","password":"Valid!Password123","$where":"sleep(1)"}',
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'UNSAFE_REQUEST_INPUT');
  assert.equal(
    securityInternals.findUnsafeKey(JSON.parse('{"__proto__":{"admin":true}}')),
    '__proto__',
  );
  assert.equal(
    securityInternals.findUnsafeKey({ nested: { 'profile.role': 'ceo' } }),
    'profile.role',
  );
});

test('malformed JSON returns a stable public error without parser internals', async () => {
  const { response, body } = await json(
    await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    }),
  );
  assert.equal(response.status, 400);
  assert.equal(body.error.code, 'INVALID_JSON');
  assert.equal(body.error.message, 'Request body contains malformed JSON');
});

test('critical business endpoints enforce authentication at the API boundary', async () => {
  for (const endpoint of [
    '/api/v1/finance/invoices',
    '/api/v1/documents',
    '/api/v1/reports/finance?from=2026-12-01&to=2026-12-12',
  ]) {
    const response = await fetch(`${baseUrl}${endpoint}`);
    const body = await response.json();
    assert.equal(response.status, 401);
    assert.equal(body.error.code, 'AUTHENTICATION_REQUIRED');
  }
});

test('validation and not-found errors retain standardized contracts', async () => {
  const invalid = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'short' }),
  });
  const invalidBody = await invalid.json();
  assert.equal(invalid.status, 422);
  assert.equal(invalidBody.error.code, 'VALIDATION_ERROR');

  const missing = await fetch(`${baseUrl}/api/v1/does-not-exist`);
  const missingBody = await missing.json();
  assert.equal(missing.status, 404);
  assert.equal(missingBody.error.code, 'ROUTE_NOT_FOUND');
  assert.ok(missing.headers.get('x-request-id'));
});
