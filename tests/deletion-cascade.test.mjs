// Удаление клиента: каскад по связанным данным, отсутствие доступа после удаления, блокировка при заказах и согласиях.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

let srv;
let admin;

before(async () => {
  srv = await startServer();
  admin = await makeAdmin(srv, 'del-admin@example.test');
});
after(() => srv.close());

async function seedClient(email) {
  const client = await registerClient(srv, email);
  await api(srv, 'POST', '/api/me/bookings', { cookie: client.cookie, body: {} });
  srv.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at) VALUES (?, 'individual-consultation', '2030-01-01T10:00:00Z', 'requested', 't', 't')`).run(client.id);
  await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: 'Заметка удаляемого клиента' } });
  await api(srv, 'POST', `/api/admin/access`, { cookie: admin.cookie, body: { userId: client.id, productId: 'free-guide' } });
  await api(srv, 'POST', `/api/me/progress/free-guide/lessons/lesson-1`, { cookie: client.cookie, body: { done: true } });
  srv.db.prepare('INSERT INTO exercise_results (user_id, exercise_id, answers, created_at) VALUES (?, ?, ?, ?)').run(client.id, 'ex-del', 'v1:x:y:z', 't');
  srv.db.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run('h', client.id, 't', '2999-01-01T00:00:00Z');
  await api(srv, 'POST', '/api/contact-requests', { body: { name: 'Удаляемый', email, channel: 'email', consent: true, language: 'ru', textVersion: 'v1' } });
  return client;
}

const count = (sql, ...args) => srv.db.prepare(sql).get(...args).n;

test('удаление клиента: данные, сессия, заметки и заявки с тем же email исчезают', async () => {
  const client = await seedClient('del-clean@example.test');
  // Предусловие: данные действительно созданы, иначе проверка ниже ничего не доказывает.
  for (const table of ['bookings', 'crm_notes', 'access_grants', 'lesson_progress', 'exercise_results', 'password_resets', 'sessions']) {
    assert.ok(count(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, client.id) > 0, `seed ${table}`);
  }
  assert.equal(count(`SELECT COUNT(*) AS n FROM contact_requests WHERE lower(email) = lower(?)`, 'del-clean@example.test'), 1);
  const res = await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(res.status, 200, JSON.stringify(res.body));

  for (const [sql] of [
    ['SELECT COUNT(*) AS n FROM users WHERE id = ?'],
  ]) assert.equal(count(sql, client.id), 0, sql);
  for (const table of ['bookings', 'crm_notes', 'access_grants', 'lesson_progress', 'exercise_results', 'password_resets', 'sessions']) {
    assert.equal(count(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, client.id), 0, table);
  }
  assert.equal(count(`SELECT COUNT(*) AS n FROM contact_requests WHERE lower(email) = lower(?)`, 'del-clean@example.test'), 0);
});

test('после удаления старая cookie, профиль и карточка клиента недоступны', async () => {
  const client = await seedClient('del-access@example.test');
  const cookie = client.cookie;
  assert.equal(await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } }).then((r) => r.status), 200);
  assert.equal((await api(srv, 'GET', '/api/me', { cookie })).status, 401);
  assert.equal((await api(srv, 'GET', '/api/me/bookings', { cookie })).status, 401);
  assert.equal((await api(srv, 'GET', '/api/me/progress', { cookie })).status, 401);
  assert.equal((await api(srv, 'GET', `/api/admin/customers/${client.id}`, { cookie: admin.cookie })).status, 404);
  const list = await api(srv, 'GET', '/api/admin/customers?q=del-access', { cookie: admin.cookie });
  assert.equal(list.body.customers.some((c) => c.id === client.id), false);
  const bookings = await api(srv, 'GET', '/api/admin/bookings', { cookie: admin.cookie });
  assert.equal(bookings.body.bookings.some((b) => b.customerId === client.id), false);
});

test('клиент с заказом и согласием: клиент удаляется, заказ и согласие остаются без привязки', async () => {
  const client = await registerClient(srv, 'del-order@example.test');
  await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value' } });
  await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, body: { type: 'marketing', granted: true, textVersion: 'v1', language: 'uk' } });
  const res = await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(count('SELECT COUNT(*) AS n FROM users WHERE id = ?', client.id), 0);
  assert.equal(count('SELECT COUNT(*) AS n FROM orders WHERE user_id IS NULL AND product_id = ?', 'inner-value') >= 1, true);
  assert.equal(count("SELECT COUNT(*) AS n FROM consents WHERE user_id IS NULL AND consent_type = 'marketing'") >= 1, true);
  // В сохранённых записях нет ни email, ни имени клиента.
  const kept = JSON.stringify([srv.db.prepare('SELECT * FROM orders').all(), srv.db.prepare('SELECT * FROM consents').all()]);
  assert.equal(kept.includes('del-order@example.test'), false);
  const orders = await api(srv, 'GET', '/api/admin/orders', { cookie: admin.cookie });
  assert.equal(orders.status, 200);
  assert.equal(orders.body.orders.some((o) => o.customerEmail === null), true);
});

test('журнал действий фиксирует удаление без email, заметок и текста заявки', async () => {
  const client = await seedClient('del-audit@example.test');
  // Id клиента может повторно использоваться SQLite после удаления, поэтому сравниваем число записей до и после.
  const countDeletes = () => srv.db.prepare(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'delete_customer' AND target = ?`).get(`user:${client.id}`).n;
  const before = countDeletes();
  const logBefore = srv.db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM audit_log').get().m;
  await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(countDeletes(), before + 1);
  const all = JSON.stringify(srv.db.prepare('SELECT action, target FROM audit_log WHERE id > ?').all(logBefore));
  assert.equal(all.includes('del-audit@example.test'), false);
  assert.equal(all.includes('Заметка удаляемого клиента'), false);
});
