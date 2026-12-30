import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a2k-shop-test-'));
process.env.A2K_DATA_DIR = dataDir;
process.env.JWT_SECRET = 'test-secret-for-shop-tests-only-0123456789abcdef';

const { hashPassword } = await import('../server/dist/security.js');

// Existing records (Step 1/2 format) must survive Step 3 untouched. The seeded
// customer has stored orders that predate the BDT shop fields.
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

const otherPassword = 'OtherPass123';
const otherUser = {
  id: 'other-user-0002',
  username: 'other_member',
  usernameLower: 'other_member',
  email: 'other.member@example.com',
  emailLower: 'other.member@example.com',
  passwordHash: await hashPassword(otherPassword),
  role: 'customer',
  createdAt: '2026-01-10T08:00:00.000Z',
  orders: [
    {
      id: 'legacy-order-1',
      reference: 'A2K-1001',
      createdAt: '2026-02-01T10:00:00.000Z',
      status: 'delivered',
      totalCents: 499,
      currency: 'USD',
      items: [{ name: 'Spark', quantity: 1, unitPriceCents: 499 }]
    }
  ]
};

const adminPassword = 'AdminPass123';
const adminUser = {
  id: 'admin-user-0003',
  username: 'shop_admin',
  usernameLower: 'shop_admin',
  email: 'shop.admin@example.com',
  emailLower: 'shop.admin@example.com',
  passwordHash: await hashPassword(adminPassword),
  role: 'admin',
  createdAt: '2026-01-01T00:00:00.000Z'
};

fs.writeFileSync(
  path.join(dataDir, 'users.json'),
  JSON.stringify({ users: [legacyUser, otherUser, adminUser] }, null, 2)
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

async function login(email, password) {
  const res = await call('POST', '/api/auth/login', { body: { email, password } });
  assert.equal(res.res.status, 200, `login failed for ${email}: ${JSON.stringify(res.json)}`);
  return sessionCookieFrom(res.setCookie);
}

test('/api/shop requires authentication', async () => {
  const { res, json } = await call('GET', '/api/shop');
  assert.equal(res.status, 401);
  assert.equal(json.error, 'Your session has expired. Please sign in again.');
});

test('/api/shop returns BDT packages, memberships and categories with ৳ BDT prices', async () => {
  limiters.login.clear();
  const cookie = await login('legacy.member@example.com', legacyPassword);
  const { res, json } = await call('GET', '/api/shop', { cookie });
  assert.equal(res.status, 200);
  assert.equal(json.currency, 'BDT');
  assert.equal(json.currencySymbol, '৳');
  assert.match(json.manualFulfillmentNote, /manual/i);
  assert.deepEqual(
    json.categories.map((c) => c.id),
    ['all', 'diamonds', 'weekly-membership', 'monthly-membership']
  );

  const ids = json.products.map((p) => p.id);
  assert.ok(ids.includes('weekly'), 'weekly membership is listed');
  assert.ok(ids.includes('monthly'), 'monthly membership is listed');
  assert.ok(json.products.filter((p) => p.kind === 'diamonds').length >= 4);

  for (const product of json.products) {
    assert.equal(typeof product.name, 'string');
    assert.ok(product.name.length > 0);
    assert.equal(typeof product.diamonds, 'number');
    assert.ok(product.diamonds > 0);
    assert.equal(typeof product.priceBdt, 'number');
    assert.ok(product.priceBdt > 0);
    assert.ok(['diamonds', 'weekly-membership', 'monthly-membership'].includes(product.category));
  }

  const weekly = json.products.find((p) => p.id === 'weekly');
  assert.equal(weekly.priceBdt, 850);
  assert.equal(weekly.period, 'week');
  const monthly = json.products.find((p) => p.id === 'monthly');
  assert.equal(monthly.priceBdt, 2450);
  assert.equal(monthly.period, 'month');
  const spark = json.products.find((p) => p.id === 'spark');
  assert.equal(spark.priceBdt, 85);
  assert.equal(spark.diamonds, 60);
});

test('customers can only see their own orders (legacy records stay intact)', async () => {
  const customerCookie = await login('legacy.member@example.com', legacyPassword);
  const mine = await call('GET', '/api/orders', { cookie: customerCookie });
  assert.equal(mine.res.status, 200);
  assert.equal(mine.json.count, 0);

  const otherCookie = await login('other.member@example.com', otherPassword);
  const theirs = await call('GET', '/api/orders', { cookie: otherCookie });
  assert.equal(theirs.res.status, 200);
  assert.equal(theirs.json.count, 1);
  assert.equal(theirs.json.orders[0].reference, 'A2K-1001');
  // Legacy order without Step 3 fields is returned with honest defaults.
  assert.equal(theirs.json.orders[0].currency, 'USD');
  assert.equal(theirs.json.orders[0].playerUid, null);
  assert.equal(theirs.json.orders[0].paymentStatus, 'pending');
  assert.equal(theirs.json.orders[0].deliveryStatus, 'pending');
});

test('order submission validates Player UID and package before saving', async () => {
  const cookie = await login('legacy.member@example.com', legacyPassword);

  const badUid = await call('POST', '/api/orders', {
    cookie,
    body: { packageId: 'spark', playerUid: 'abc123' }
  });
  assert.equal(badUid.res.status, 400);
  assert.ok(badUid.json.fieldErrors.playerUid);
  assert.match(badUid.json.fieldErrors.playerUid, /Player UID/i);

  const shortUid = await call('POST', '/api/orders', {
    cookie,
    body: { packageId: 'spark', playerUid: '1234567' }
  });
  assert.equal(shortUid.res.status, 400);
  assert.ok(shortUid.json.fieldErrors.playerUid);

  const missingUid = await call('POST', '/api/orders', {
    cookie,
    body: { packageId: 'spark' }
  });
  assert.equal(missingUid.res.status, 400);
  assert.ok(missingUid.json.fieldErrors.playerUid);

  const badPackage = await call('POST', '/api/orders', {
    cookie,
    body: { packageId: 'not-a-package', playerUid: '123456789' }
  });
  assert.equal(badPackage.res.status, 400);
  assert.ok(badPackage.json.fieldErrors.packageId);

  const stillEmpty = await call('GET', '/api/orders', { cookie });
  assert.equal(stillEmpty.json.count, 0, 'invalid submissions are not saved');

  const unauth = await call('POST', '/api/orders', {
    body: { packageId: 'spark', playerUid: '123456789' }
  });
  assert.equal(unauth.res.status, 401);
});

test('submitted order is saved, scoped to the buyer, and pending manual fulfilment', async () => {
  const cookie = await login('legacy.member@example.com', legacyPassword);

  const created = await call('POST', '/api/orders', {
    cookie,
    body: { packageId: 'spark', playerUid: ' 123456789 ' }
  });
  assert.equal(created.res.status, 201, JSON.stringify(created.json));
  const order = created.json.order;
  assert.match(order.reference, /^A2K-[A-Z0-9]+$/);
  assert.equal(order.playerUid, '123456789');
  assert.equal(order.packageId, 'spark');
  assert.equal(order.packageCategory, 'diamonds');
  assert.equal(order.currency, 'BDT');
  assert.equal(order.totalCents, 8500);
  assert.equal(order.diamonds, 60);
  assert.equal(order.bonusDiamonds, 0);
  assert.equal(order.status, 'pending');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.deliveryStatus, 'pending');
  assert.equal(order.items[0].name, 'Spark');
  assert.match(created.json.notice, /manual/i);

  // Saved to disk in the JSON store.
  const onDisk = JSON.parse(fs.readFileSync(path.join(dataDir, 'users.json'), 'utf8'));
  const legacy = onDisk.users.find((u) => u.email === 'legacy.member@example.com');
  assert.equal(legacy.orders.length, 1);
  assert.equal(legacy.orders[0].reference, order.reference);
  assert.equal(legacy.passwordHash, legacyUser.passwordHash, 'existing user record preserved');
  assert.ok(onDisk.users.find((u) => u.email === 'other.member@example.com'));
  assert.ok(onDisk.users.find((u) => u.email === 'shop.admin@example.com'));

  // Buyer sees it; the other customer only sees their own older order.
  const mine = await call('GET', '/api/orders', { cookie });
  assert.equal(mine.json.count, 1);
  assert.equal(mine.json.orders[0].reference, order.reference);

  const otherCookie = await login('other.member@example.com', otherPassword);
  const otherList = await call('GET', '/api/orders', { cookie: otherCookie });
  assert.equal(otherList.json.count, 1);
  assert.equal(otherList.json.orders[0].reference, 'A2K-1001');
  assert.ok(!otherList.json.orders.some((o) => o.reference === order.reference));
});

test('weekly and monthly membership orders save the membership category and period quantity', async () => {
  const cookie = await login('legacy.member@example.com', legacyPassword);
  for (const [packageId, expected] of [
    ['weekly', { totalCents: 85000, diamonds: 50, category: 'weekly-membership', name: 'Weekly Membership' }],
    ['monthly', { totalCents: 245000, diamonds: 250, category: 'monthly-membership', name: 'Monthly Membership' }]
  ]) {
    const res = await call('POST', '/api/orders', {
      cookie,
      body: { packageId, playerUid: '987654321' }
    });
    assert.equal(res.res.status, 201, JSON.stringify(res.json));
    assert.equal(res.json.order.packageCategory, expected.category);
    assert.equal(res.json.order.packageName, expected.name);
    assert.equal(res.json.order.totalCents, expected.totalCents);
    assert.equal(res.json.order.diamonds, expected.diamonds);
    assert.equal(res.json.order.paymentStatus, 'pending');
    assert.equal(res.json.order.deliveryStatus, 'pending');
  }
});

test('/api/admin/orders rejects customers and lists every customer order for admins', async () => {
  const customerCookie = await login('legacy.member@example.com', legacyPassword);
  const forbidden = await call('GET', '/api/admin/orders', { cookie: customerCookie });
  assert.equal(forbidden.res.status, 403);
  assert.match(forbidden.json.error, /Administrator/i);

  const unauth = await call('GET', '/api/admin/orders');
  assert.equal(unauth.res.status, 401);

  const adminCookie = await login('shop.admin@example.com', adminPassword);
  const all = await call('GET', '/api/admin/orders', { cookie: adminCookie });
  assert.equal(all.res.status, 200, JSON.stringify(all.json));
  assert.equal(all.json.count, all.json.orders.length);
  assert.equal(all.json.orders.length, 4, 'legacy order + three new orders');

  const references = all.json.orders.map((o) => o.reference);
  assert.ok(references.includes('A2K-1001'), 'legacy customer order is included');
  assert.ok(new Set(references).size === references.length, 'references are unique');

  const newOrder = all.json.orders.find((o) => o.packageId === 'spark');
  assert.equal(newOrder.customer.username, 'legacy_member');
  assert.equal(newOrder.customer.email, 'legacy.member@example.com');
  assert.ok(!('passwordHash' in newOrder.customer), 'customer secrets are not exposed');

  const legacyOrder = all.json.orders.find((o) => o.reference === 'A2K-1001');
  assert.equal(legacyOrder.customer.username, 'other_member');
});
