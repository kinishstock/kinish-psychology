// Матрица доступа: каждый админ-маршрут закрыт для гостя (401) и для клиента (403).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

let srv;
let client;
let adminSession;

before(async () => {
  srv = await startServer();
  client = await registerClient(srv, 'matrix-client@example.test');
  adminSession = await makeAdmin(srv, 'matrix-admin@example.test');
});

after(() => srv.close());

const adminRoutes = [
  ['GET', '/api/admin/customers'],
  ['GET', '/api/admin/customers/{id}'],
  ['PATCH', '/api/admin/customers/{id}'],
  ['POST', '/api/admin/customers/{id}/notes'],
  ['DELETE', '/api/admin/customers/{id}'],
  ['GET', '/api/admin/bookings'],
  ['PATCH', '/api/admin/bookings/1'],
  ['GET', '/api/admin/orders'],
  ['GET', '/api/admin/catalog'],
  ['POST', '/api/admin/access'],
  ['DELETE', '/api/admin/access/{id}/inner-value'],
  ['POST', '/api/admin/products'],
  ['PATCH', '/api/admin/products/inner-value'],
  ['DELETE', '/api/admin/products/inner-value'],
  ['GET', '/api/admin/audit'],
  ['GET', '/api/admin/contact-requests'],
  ['PATCH', '/api/admin/contact-requests/1'],
  ['DELETE', '/api/admin/contact-requests/1'],
];

const fill = (path) => path.replace('{id}', String(client.id));

for (const [method, rawPath] of adminRoutes) {
  const body = method === 'GET' ? undefined : {};

  test(`${method} ${rawPath}: гость получает 401`, async () => {
    const res = await api(srv, method, fill(rawPath), { body });
    assert.equal(res.status, 401);
  });

  test(`${method} ${rawPath}: клиент получает 403`, async () => {
    const res = await api(srv, method, fill(rawPath), { body, cookie: client.cookie });
    assert.equal(res.status, 403);
  });

  test(`${method} ${rawPath}: админ не получает 401/403`, async () => {
    const res = await api(srv, method, fill(rawPath), { body, cookie: adminSession.cookie });
    assert.ok(![401, 403].includes(res.status), `status ${res.status}`);
  });
}

test('клиент видит только собственные записи и доступы', async () => {
  const other = await registerClient(srv, 'matrix-other@example.test');
  srv.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at) VALUES (?, 'x', '2030-01-01T10:00:00Z', 'requested', '2026-01-01', '2026-01-01')`).run(other.id);
  const mine = await api(srv, 'GET', '/api/me/bookings', { cookie: client.cookie });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body.bookings, []);
});

test('клиент не может создать бесплатный доступ сам себе через admin-маршрут и получить платный без оплаты', async () => {
  const res = await api(srv, 'POST', '/api/admin/access', { body: { userId: client.id, productId: 'inner-value' }, cookie: client.cookie });
  assert.equal(res.status, 403);
  const paid = await api(srv, 'POST', '/api/admin/access', { body: { userId: client.id, productId: 'inner-value' }, cookie: adminSession.cookie });
  assert.equal(paid.status, 409);
  assert.equal(paid.body.error, 'paid_access_requires_payment');
});
