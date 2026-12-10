import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

let srv;
let alice;
let bob;
let admin;

before(async () => {
  srv = await startServer();
  alice = await registerClient(srv, 'alice@example.test');
  bob = await registerClient(srv, 'bob@example.test');
  admin = await makeAdmin(srv, 'admin@example.test');
});
after(async () => { await srv.close(); });

function bookingFor(userId, scheduledAt = '2030-02-01T09:00:00.000Z') {
  return Number(srv.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at)
    VALUES (?, 'individual-consultation', ?, 'requested', 't', 't')`).run(userId, scheduledAt).lastInsertRowid);
}

test('все клиентские маршруты требуют сессию', async () => {
  const paths = ['/api/me', '/api/me/access', '/api/me/bookings', '/api/me/consents', '/api/me/access/free-guide'];
  for (const path of paths) {
    assert.equal((await api(srv, 'GET', path)).status, 401, path);
  }
});

test('подделанная cookie и cookie выйдувшего пользователя не работают', async () => {
  const forged = await api(srv, 'GET', '/api/me', { cookie: 'kp_session=forged-token-value' });
  assert.equal(forged.status, 401);
  const throwaway = await registerClient(srv, 'throwaway@example.test');
  await api(srv, 'POST', '/api/auth/logout', { cookie: throwaway.cookie });
  assert.equal((await api(srv, 'GET', '/api/me', { cookie: throwaway.cookie })).status, 401);
});

test('отключённый аккаунт теряет доступ, даже с действующей сессией', async () => {
  const user = await registerClient(srv, 'disabled@example.test');
  srv.db.prepare('UPDATE users SET disabled = 1 WHERE id = ?').run(user.id);
  assert.equal((await api(srv, 'GET', '/api/me', { cookie: user.cookie })).status, 401);
  srv.db.prepare('UPDATE users SET disabled = 0 WHERE id = ?').run(user.id);
});

test('профиль меняется только у владельца сессии', async () => {
  const res = await api(srv, 'PATCH', '/api/me', { cookie: alice.cookie, body: { name: 'Алиса' } });
  assert.equal(res.body.user.name, 'Алиса');
  const bobProfile = await api(srv, 'GET', '/api/me', { cookie: bob.cookie });
  assert.equal(bobProfile.body.user.name, 'Тест');
  assert.equal(bobProfile.body.user.email, 'bob@example.test');
});

test('записи клиента видны только ему', async () => {
  bookingFor(bob.id);
  const mine = await api(srv, 'GET', '/api/me/bookings', { cookie: alice.cookie });
  assert.deepEqual(mine.body.bookings, []);
  const theirs = await api(srv, 'GET', '/api/me/bookings', { cookie: bob.cookie });
  assert.equal(theirs.body.bookings.length, 1);
});

test('клиент не может изменить статус чужой записи', async () => {
  const id = bookingFor(bob.id, '2030-03-01T09:00:00.000Z');
  const res = await api(srv, 'PATCH', `/api/admin/bookings/${id}`, { cookie: alice.cookie, body: { status: 'confirmed' } });
  assert.equal(res.status, 403);
  const row = srv.db.prepare('SELECT status FROM bookings WHERE id = ?').get(id);
  assert.equal(row.status, 'requested');
});

test('бесплатный доступ Боба не открывает доступ Алисе и наоборот', async () => {
  assert.equal((await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: bob.cookie })).status, 201);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: alice.cookie })).status, 403);
  const aliceAccess = await api(srv, 'GET', '/api/me/access', { cookie: alice.cookie });
  assert.deepEqual(aliceAccess.body.access, []);
  assert.equal((await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: alice.cookie })).status, 201);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: alice.cookie })).status, 200);
});

test('платный курс не открывается ни по заказу, ни по claim', async () => {
  const order = await api(srv, 'POST', '/api/orders', { cookie: alice.cookie, body: { productId: 'procrastination' } });
  assert.equal(order.status, 503);
  assert.equal((await api(srv, 'GET', '/api/me/access/procrastination', { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'POST', '/api/products/procrastination/claim-free', { cookie: alice.cookie })).status, 403);
});

test('заказ привязан к сессии, а не к id из тела запроса', async () => {
  const res = await api(srv, 'POST', '/api/orders', { cookie: alice.cookie, body: { productId: 'inner-value', userId: bob.id } });
  assert.equal(res.status, 503);
  const row = srv.db.prepare('SELECT user_id FROM orders WHERE id = ?').get(res.body.order.id);
  assert.equal(row.user_id, alice.id);
});

test('клиент не видит заметки администратора ни в одном своём маршруте', async () => {
  await api(srv, 'POST', `/api/admin/customers/${bob.id}/notes`, { cookie: admin.cookie, body: { body: 'Секретно для Боба' } });
  for (const path of ['/api/me', '/api/me/bookings', '/api/me/consents', '/api/me/access']) {
    const res = await api(srv, 'GET', path, { cookie: alice.cookie });
    assert.equal(JSON.stringify(res.body).includes('Секретно'), false, path);
  }
});

test('клиент не открывает карточку и список клиентов администратора', async () => {
  assert.equal((await api(srv, 'GET', `/api/admin/customers/${bob.id}`, { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'GET', '/api/admin/customers', { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'GET', '/api/admin/audit', { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'DELETE', `/api/admin/customers/${bob.id}`, { cookie: alice.cookie, body: { confirm: 'DELETE' } })).status, 403);
});

test('администратор видит только клиентов, не других админов', async () => {
  const list = await api(srv, 'GET', '/api/admin/customers?limit=100', { cookie: admin.cookie });
  assert.equal(list.body.customers.every((c) => c.email && !c.email.startsWith('admin@')), true);
});

test('консультация не создаётся клиентом, когда гейт закрыт', async () => {
  const res = await api(srv, 'POST', '/api/bookings', { cookie: alice.cookie, body: { serviceId: 'individual-consultation', scheduledAt: '2030-01-01T10:00:00.000Z' } });
  assert.equal(res.body.error, 'service_unavailable');
});

test('курс-консультацию нельзя получить как бесплатный материал', async () => {
  const res = await api(srv, 'POST', '/api/products/individual-consultation/claim-free', { cookie: alice.cookie });
  assert.equal(res.status, 404);
});
