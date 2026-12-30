import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2k-home-test-'));
process.env.A2K_DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-secret-for-home-tests-only-0123456789abcdef';

const { hashPassword } = await import('../server/dist/security.js');

// Existing Step 1 accounts, written in the original on-disk format (no wallet,
// membership or orders fields). The tests prove these records are preserved and
// exposed with honest zero defaults instead of fabricated data.
const legacyPassword = 'LegacyPass123';
const legacyUser = {
  id: 'legacy-user-0001',
  username: 'legacy_member',
  usernameLower: 'legacy_member',
  email: 'legacy.member@example.com',
  emailLower: 'legacy.member@example.com',
  passwordHash: await hashPassword(legacyPassword),
  role: 'customer',
  createdAt: '2026-01-02T03:04:05.000Z'
};

// An account with genuinely stored balance, membership and orders — the API
// must return those stored values verbatim.
const shopPassword = 'ShopPass123';
const seededOrders = [
  { id: 'ord-1', reference: 'A2K-1001', createdAt: '2026-02-01T10:00:00.000Z', status: 'delivered', totalCents: 499, currency: 'USD', items: [{ name: 'Spark', quantity: 1, unitPriceCents: 499 }] },
  { id: 'ord-2', reference: 'A2K-1002', createdAt: '2026-02-14T10:00:00.000Z', status: 'delivered', totalCents: 1999, currency: 'USD', items: [{ name: 'Brilliance', quantity: 1, unitPriceCents: 1999 }] },
  { id: 'ord-3', reference: 'A2K-1003', createdAt: '2026-02-20T10:00:00.000Z', status: 'delivered', totalCents: 999, currency: 'USD', items: [{ name: 'Weekly Membership', quantity: 1, unitPriceCents: 999 }] },
  { id: 'ord-4', reference: 'A2K-1004', createdAt: '2026-03-01T10:00:00.000Z', status: 'shipped', totalCents: 4999, currency: 'USD', items: [{ name: 'Radiance', quantity: 1, unitPriceCents: 4999 }] },
  { id: 'ord-5', reference: 'A2K-1005', createdAt: '2026-03-08T10:00:00.000Z', status: 'shipped', totalCents: 9999, currency: 'USD', items: [{ name: 'Sovereign', quantity: 1, unitPriceCents: 9999 }] },
  { id: 'ord-6', reference: 'A2K-1006', createdAt: '2026-03-15T10:00:00.000Z', status: 'processing', totalCents: 2999, currency: 'USD', items: [{ name: 'Monthly Membership', quantity: 1, unitPriceCents: 2999 }] },
  { id: 'ord-7', reference: 'A2K-1007', createdAt: '2026-03-22T10:00:00.000Z', status: 'processing', totalCents: 1999, currency: 'USD', items: [{ name: 'Brilliance', quantity: 1, unitPriceCents: 1999 }, { name: 'Gift wrap', quantity: 1, unitPriceCents: 0 }] }
];
const seededUser = {
  id: 'seeded-user-0002',
  username: 'vault_member',
  usernameLower: 'vault_member',
  email: 'vault.member@example.com',
  emailLower: 'vault.member@example.com',
  passwordHash: await hashPassword(shopPassword),
  role: 'customer',
  createdAt: '2026-01-20T08:00:00.000Z',
  walletBalanceCents: 4200,
  membership: {
    plan: 'monthly',
    status: 'active',
    startedAt: '2026-03-01T00:00:00.000Z',
    renewsAt: '2026-04-01T00:00:00.000Z'
  },
  orders: seededOrders
};

fs.writeFileSync(
  path.join(dataDir, 'users.json'),
  JSON.stringify({ users: [legacyUser, seededUser] }, null, 2)
);

const { createApp } = await import('../server/dist/app.js');
const { app, store, limiters } = createApp({ dataDir });

const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});
const base = `http://127.0.0.1:${server.address().port}`;

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function call(method, url, { body, cookie } = {}) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return {
    res,
    json,
    setCookie: res.headers.getSetCookie ? res.headers.getSetCookie() : []
  };
}

function sessionCookieFrom(setCookies) {
  const header = setCookies.find((c) => c.startsWith('a2k_session='));
  return header ? header.split(';')[0] : null;
}

const unique = () => Math.random().toString(36).slice(2, 8);

test('/api/home requires authentication', async () => {
  const { res, json } = await call('GET', '/api/home');
  assert.equal(res.status, 401);
  assert.equal(json.error, 'Your session has expired. Please sign in again.');
});

test('new customer home returns zero wallet, no orders and all shop sections', async () => {
  limiters.register.clear();
  const name = `home_${unique()}`;
  const email = `${name}@example.com`;
  const reg = await call('POST', '/api/auth/register', {
    body: { username: name, email, password: 'HomePass123', confirmPassword: 'HomePass123' }
  });
  assert.equal(reg.res.status, 201);
  const cookie = sessionCookieFrom(reg.setCookie);
  assert.ok(cookie);

  const { res, json } = await call('GET', '/api/home', { cookie });
  assert.equal(res.status, 200);
  assert.equal(json.user.username, name);
  assert.equal(json.user.email, email);

  // Honest defaults: no fake balance and no fake orders.
  assert.deepEqual(json.wallet, { balanceCents: 0, currency: 'USD' });
  assert.deepEqual(json.recentOrders, []);
  assert.equal(json.membership.active, false);
  assert.equal(json.membership.plan, null);

  // Shop content sections exist.
  assert.ok(Array.isArray(json.diamondPackages) && json.diamondPackages.length >= 4);
  for (const pkg of json.diamondPackages) {
    assert.equal(typeof pkg.name, 'string');
    assert.ok(pkg.diamonds > 0);
    assert.ok(pkg.priceUsd > 0);
  }
  const weekly = json.memberships.find((m) => m.plan === 'weekly');
  const monthly = json.memberships.find((m) => m.plan === 'monthly');
  assert.equal(weekly?.name, 'Weekly Membership');
  assert.equal(monthly?.name, 'Monthly Membership');
  assert.ok(weekly.perks.length > 0 && monthly.perks.length > 0);
  assert.ok(Array.isArray(json.vipOffers) && json.vipOffers.length >= 3);

  // Account overview agrees with the stored record.
  const overview = await call('GET', '/api/account/overview', { cookie });
  assert.equal(overview.res.status, 200);
  assert.equal(overview.json.stats.orders, 0);
  assert.equal(overview.json.wallet.balanceCents, 0);
});

test('legacy Step 1 accounts are preserved and show zero balance with no orders', async () => {
  const login = await call('POST', '/api/auth/login', {
    body: { identifier: 'legacy_member', password: legacyPassword }
  });
  assert.equal(login.res.status, 200);
  const cookie = sessionCookieFrom(login.setCookie);
  assert.ok(cookie);

  const { res, json } = await call('GET', '/api/home', { cookie });
  assert.equal(res.status, 200);
  assert.equal(json.user.id, legacyUser.id);
  assert.equal(json.user.username, 'legacy_member');
  assert.deepEqual(json.wallet, { balanceCents: 0, currency: 'USD' });
  assert.deepEqual(json.recentOrders, []);
  assert.equal(json.membership.active, false);

  // Nothing was deleted from the data file: both seeded records remain intact.
  const onDisk = JSON.parse(fs.readFileSync(store.file, 'utf8'));
  const ids = onDisk.users.map((u) => u.id);
  assert.ok(ids.includes(legacyUser.id));
  assert.ok(ids.includes(seededUser.id));
  const storedLegacy = onDisk.users.find((u) => u.id === legacyUser.id);
  assert.equal(storedLegacy.passwordHash, legacyUser.passwordHash);
  assert.equal(storedLegacy.email, legacyUser.email);
  assert.ok(
    store.count() >= 3,
    'new registration must append to, not replace, existing accounts'
  );
});

test('home returns the stored wallet balance and real recent orders (newest first, max 5)', async () => {
  const login = await call('POST', '/api/auth/login', {
    body: { identifier: 'vault.member@example.com', password: shopPassword }
  });
  assert.equal(login.res.status, 200);
  const cookie = sessionCookieFrom(login.setCookie);
  assert.ok(cookie);

  const { res, json } = await call('GET', '/api/home', { cookie });
  assert.equal(res.status, 200);
  assert.deepEqual(json.wallet, { balanceCents: 4200, currency: 'USD' });
  assert.equal(json.membership.active, true);
  assert.equal(json.membership.plan, 'monthly');
  assert.equal(json.membership.renewsAt, '2026-04-01T00:00:00.000Z');

  assert.equal(json.recentOrders.length, 5);
  assert.deepEqual(
    json.recentOrders.map((o) => o.reference),
    ['A2K-1007', 'A2K-1006', 'A2K-1005', 'A2K-1004', 'A2K-1003']
  );
  assert.equal(json.recentOrders[0].totalCents, 1999);
  assert.equal(json.recentOrders[0].itemCount, 2);
  assert.equal(json.recentOrders[0].status, 'processing');

  const overview = await call('GET', '/api/account/overview', { cookie });
  assert.equal(overview.res.status, 200);
  assert.equal(overview.json.stats.orders, 7);
  assert.equal(overview.json.wallet.balanceCents, 4200);
  assert.equal(overview.json.membership.plan, 'monthly');
});
