import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import type { Server } from 'node:http';
import { createBasicAuthMiddleware, createSameOriginWriteGuard } from '../security.ts';

const username = 'test-owner';
const password = 'test-password';
const authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;

let server: Server;
let baseUrl: string;

before(async () => {
  const app = express();
  app.use(createBasicAuthMiddleware(username, password));
  app.use(createSameOriginWriteGuard());
  app.get('/private', (_req, res) => res.send('private'));
  app.post('/write', (_req, res) => res.send('written'));

  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('requires valid Basic credentials', async () => {
  const unauthenticated = await fetch(`${baseUrl}/private`);
  assert.equal(unauthenticated.status, 401);
  assert.match(unauthenticated.headers.get('www-authenticate') ?? '', /^Basic/);

  const invalid = await fetch(`${baseUrl}/private`, {
    headers: { Authorization: 'Basic dXNlcjpiYWQ=' },
  });
  assert.equal(invalid.status, 401);

  const authenticated = await fetch(`${baseUrl}/private`, {
    headers: { Authorization: authorization },
  });
  assert.equal(authenticated.status, 200);
});

test('rejects writes without a same-origin browser request', async () => {
  const missingOrigin = await fetch(`${baseUrl}/write`, {
    method: 'POST',
    headers: { Authorization: authorization },
  });
  assert.equal(missingOrigin.status, 403);

  const crossOrigin = await fetch(`${baseUrl}/write`, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      Origin: 'https://evil.example',
      'Sec-Fetch-Site': 'cross-site',
    },
  });
  assert.equal(crossOrigin.status, 403);

  const sameOrigin = await fetch(`${baseUrl}/write`, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      Origin: baseUrl,
      'Sec-Fetch-Site': 'same-origin',
    },
  });
  assert.equal(sameOrigin.status, 200);
});
