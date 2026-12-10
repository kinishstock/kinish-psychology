// Неоплаченный заказ не открывает платные курсы ни одним маршрутом.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

let srv;
let client;
let admin;

before(async () => {
  srv = await startServer();
  client = await registerClient(srv, 'unpaid@example.test');
  admin = await makeAdmin(srv, 'unpaid-admin@example.test');
  await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value' } });
});

after(() => srv.close());

test('заказ not_paid: доступа нет в списке, по id и в прогрессе урока', async () => {
  const list = await api(srv, 'GET', '/api/me/access', { cookie: client.cookie });
  assert.equal(list.body.access.some((a) => a.productId === 'inner-value'), false);
  assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: client.cookie })).status, 403);
  const progress = await api(srv, 'POST', '/api/me/progress/inner-value/lessons/l1', { cookie: client.cookie, body: { done: true } });
  assert.equal(progress.status, 403);
});

test('заказ not_paid: бесплатный обход через claim-free и ручную выдачу админом не работает', async () => {
  const claim = await api(srv, 'POST', '/api/products/inner-value/claim-free', { cookie: client.cookie });
  assert.ok(claim.status >= 400, `claim-free вернул ${claim.status}`);
  const grant = await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: client.id, productId: 'inner-value' } });
  assert.equal(grant.status, 409);
  assert.equal(grant.body.error, 'paid_access_requires_payment');
});

test('профиль клиента не меняет статус оплаты заказа', async () => {
  await api(srv, 'PATCH', '/api/me', { cookie: client.cookie, body: { name: 'Тест', payment_status: 'paid', paymentStatus: 'paid' } });
  const orders = srv.db.prepare('SELECT payment_status FROM orders WHERE user_id = ?').all(client.id);
  assert.ok(orders.length > 0);
  assert.ok(orders.every((o) => o.payment_status === 'not_paid'));
  assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: client.cookie })).status, 403);
});
