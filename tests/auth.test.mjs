import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2k-auth-test-'));
process.env.A2K_DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-secret-for-auth-tests-only-0123456789abcdef';

const { createApp } = await import('../server/dist/app.js');
const { app, store, limiters } = createApp({ dataDir });

const server = await new Promise((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const base = `http://127.0.0.1:${server.address().port}`;

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function call(method, url, { body, cookie } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let json = null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) json = await res.json().catch(() => null);
  return { res, json, setCookie: res.headers.getSetCookie?.() || [] };
}

function sessionCookieFrom(setCookies) {
  const entry = setCookies.find((c) => c.startsWith('a2k_session='));
  return entry ? entry.split(';')[0] : null;
}

const unique = () => Math.random().toString(36).slice(2, 8);

test('health endpoint responds', async () => {
  const { res, json } = await call('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(json.status, 'ok');
});

test('register rejects weak input with field errors', async () => {
  const { res, json } = await call('POST', '/api/auth/register', {
    body: { username: 'ab', email: 'not-an-email', password: 'short', confirmPassword: 'other' }
  });
  assert.equal(res.status, 400);
  assert.ok(json.fieldErrors.username);
  assert.ok(json.fieldErrors.email);
  assert.ok(json.fieldErrors.password);
  assert.ok(json.fieldErrors.confirmPassword);
});

test('register creates account, sets httpOnly cookie and hashes password', async () => {
  const name = `gem_${unique()}`;
  const email = `${name}@example.com`;
  const { res, json, setCookie } = await call('POST', '/api/auth/register', {
    body: { username: name, email, password: 'Sparkle123', confirmPassword: 'Sparkle123' }
  });
  assert.equal(res.status, 201);
  assert.equal(json.user.username, name);
  assert.equal(json.user.email, email);
  assert.equal(json.user.passwordHash, undefined);

  const cookie = sessionCookieFrom(setCookie);
  assert.ok(cookie, 'session cookie should be set');
  const rawCookie = setCookie.find((c) => c.startsWith('a2k_session='));
  assert.match(rawCookie, /HttpOnly/i);
  assert.match(rawCookie, /SameSite=Lax/i);

  // Password must be stored hashed, never in plain text.
  const stored = store.findByEmail(email);
  assert.ok(stored);
  assert.notEqual(stored.passwordHash, 'Sparkle123');
  assert.match(stored.passwordHash, /^\$2[aby]\$/);
  const fileContents = fs.readFileSync(store.file, 'utf8');
  assert.ok(!fileContents.includes('Sparkle123'), 'plaintext password must not be persisted');

  // Session cookie authenticates /auth/me and the protected overview.
  const me = await call('GET', '/api/auth/me', { cookie });
  assert.equal(me.res.status, 200);
  assert.equal(me.json.user.email, email);

  const overview = await call('GET', '/api/account/overview', { cookie });
  assert.equal(overview.res.status, 200);
  assert.equal(overview.json.user.id, json.user.id);

  // Duplicate email and username are rejected.
  const dupEmail = await call('POST', '/api/auth/register', {
    body: { username: `other_${unique()}`, email, password: 'Sparkle123', confirmPassword: 'Sparkle123' }
  });
  assert.equal(dupEmail.res.status, 409);
  assert.ok(dupEmail.json.fieldErrors.email);

  const dupUser = await call('POST', '/api/auth/register', {
    body: { username: name, email: `o_${unique()}@example.com`, password: 'Sparkle123', confirmPassword: 'Sparkle123' }
  });
  assert.equal(dupUser.res.status, 409);
  assert.ok(dupUser.json.fieldErrors.username);
});

test('login works with email or username, rejects wrong password', async () => {
  const name = `shopper_${unique()}`;
  const email = `${name}@example.com`;
  const reg = await call('POST', '/api/auth/register', {
    body: { username: name, email, password: 'Diamond123', confirmPassword: 'Diamond123' }
  });
  assert.equal(reg.res.status, 201);

  const wrong = await call('POST', '/api/auth/login', {
    body: { identifier: email, password: 'WrongPass123' }
  });
  assert.equal(wrong.res.status, 401);
  assert.equal(wrong.json.error, 'Invalid email/username or password.');

  const unknown = await call('POST', '/api/auth/login', {
    body: { identifier: `nobody_${unique()}@example.com`, password: 'Diamond123' }
  });
  assert.equal(unknown.res.status, 401);
  assert.equal(unknown.json.error, 'Invalid email/username or password.');

  const byEmail = await call('POST', '/api/auth/login', { body: { identifier: email, password: 'Diamond123' } });
  assert.equal(byEmail.res.status, 200);
  const cookieEmail = sessionCookieFrom(byEmail.setCookie);
  assert.ok(cookieEmail);

  const byUser = await call('POST', '/api/auth/login', { body: { identifier: name, password: 'Diamond123' } });
  assert.equal(byUser.res.status, 200);
  const cookieUser = sessionCookieFrom(byUser.setCookie);
  assert.ok(cookieUser);

  // Logout clears the cookie and the session can no longer be used.
  const logout = await call('POST', '/api/auth/logout', { cookie: cookieEmail });
  assert.equal(logout.res.status, 200);
  assert.match(logout.setCookie.join(';'), /a2k_session=;/);

  const after = await call('GET', '/api/auth/me', { cookie: 'a2k_session=invalid-token' });
  assert.equal(after.res.status, 401);
  const noCookie = await call('GET', '/api/auth/me');
  assert.equal(noCookie.res.status, 401);
  const protectedNoCookie = await call('GET', '/api/account/overview');
  assert.equal(protectedNoCookie.res.status, 401);
});

test('login rate limiting kicks in after repeated failures', async () => {
  limiters.loginByIdentifier.clear();
  limiters.loginByIp.clear();
  const name = `limit_${unique()}`;
  const email = `${name}@example.com`;
  await call('POST', '/api/auth/register', {
    body: { username: name, email, password: 'LimitPass123', confirmPassword: 'LimitPass123' }
  });

  let statuses = [];
  for (let i = 0; i < 9; i++) {
    const r = await call('POST', '/api/auth/login', { body: { identifier: email, password: 'Nope12345' } });
    statuses.push(r.res.status);
  }
  assert.deepEqual(statuses.slice(0, 8), [401, 401, 401, 401, 401, 401, 401, 401]);
  assert.equal(statuses[8], 429);

  // Even the correct password is blocked while the limiter is active.
  const blocked = await call('POST', '/api/auth/login', { body: { identifier: email, password: 'LimitPass123' } });
  assert.equal(blocked.res.status, 429);
  assert.ok(blocked.json.retryAfterSeconds > 0);
});

test('security headers are present', async () => {
  const { res } = await call('GET', '/api/health');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('content-security-policy')?.includes("default-src 'self'"));
  assert.equal(res.headers.get('cache-control'), 'no-store');
});
