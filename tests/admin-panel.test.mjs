import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';
import { BOOKING_NEXT as CLIENT_BOOKING_NEXT, errorText } from '../admin/admin.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let srv;
let admin;
let alice;
let bob;

before(async () => {
  srv = await startServer();
  admin = await makeAdmin(srv, 'panel-admin@example.test');
  alice = await registerClient(srv, 'panel-alice@example.test');
  bob = await registerClient(srv, 'panel-bob@example.test');
});
after(async () => { await srv.close(); });

test('роль берётся только с сервера: регистрация с role=admin не даёт прав', async () => {
  const res = await api(srv, 'POST', '/api/auth/register', { body: { email: 'escalate@example.test', password: 'correct-horse-battery', role: 'admin' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'client');
  assert.equal((await api(srv, 'GET', '/api/admin/customers', { cookie: res.cookie })).status, 403);
});

test('все новые админ-маршруты закрыты для гостя и клиента', async () => {
  const paths = [['GET', '/api/admin/orders'], ['GET', '/api/admin/catalog'], ['POST', '/api/admin/access'], ['DELETE', `/api/admin/access/${bob.id}/free-guide`]];
  for (const [method, path] of paths) {
    const body = method === 'GET' ? undefined : {};
    assert.equal((await api(srv, method, path, { body })).status, 401, `guest ${method} ${path}`);
    assert.equal((await api(srv, method, path, { cookie: alice.cookie, body })).status, 403, `client ${method} ${path}`);
  }
});

test('админ выдаёт бесплатный материал, клиент получает доступ, другой клиент — нет', async () => {
  const res = await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: alice.id, productId: 'free-guide' } });
  assert.equal(res.status, 201);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: alice.cookie })).status, 200);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: bob.cookie })).status, 403);
});

test('платный материал админом не выдаётся: оплаты нет', async () => {
  const res = await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: alice.id, productId: 'inner-value' } });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'paid_access_requires_payment');
  assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: alice.cookie })).status, 403);
});

test('консультация и несуществующий материал не выдаются как доступ', async () => {
  assert.equal((await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: alice.id, productId: 'individual-consultation' } })).status, 404);
  assert.equal((await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: alice.id, productId: 'nope' } })).status, 404);
});

test('выдача доступа администратору или несуществующему пользователю отклоняется', async () => {
  assert.equal((await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: admin.id, productId: 'free-guide' } })).status, 404);
  assert.equal((await api(srv, 'POST', '/api/admin/access', { cookie: admin.cookie, body: { userId: 999999, productId: 'free-guide' } })).status, 404);
});

test('отзыв доступа закрывает материал, повторный отзыв — 404', async () => {
  const res = await api(srv, 'DELETE', `/api/admin/access/${alice.id}/free-guide`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(res.status, 200);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'DELETE', `/api/admin/access/${alice.id}/free-guide`, { cookie: admin.cookie, body: {} })).status, 404);
});

test('выдача и отзыв записываются в журнал без лишних данных', async () => {
  const entries = srv.db.prepare(`SELECT action, target FROM audit_log WHERE action IN ('grant_access', 'revoke_access')`).all();
  assert.ok(entries.some((e) => e.action === 'grant_access'));
  assert.ok(entries.some((e) => e.action === 'revoke_access'));
  assert.equal(entries.some((e) => e.target.includes('@')), false);
});

test('заказы: админ видит статусы, клиент — нет', async () => {
  await api(srv, 'POST', '/api/orders', { cookie: bob.cookie, body: { productId: 'procrastination' } });
  const list = await api(srv, 'GET', '/api/admin/orders', { cookie: admin.cookie });
  assert.equal(list.status, 200);
  assert.equal(list.body.orders.some((o) => o.paymentStatus === 'not_paid' && o.customerEmail === 'panel-bob@example.test'), true);
  assert.equal((await api(srv, 'GET', '/api/admin/orders', { cookie: bob.cookie })).status, 403);
  assert.equal((await api(srv, 'GET', '/api/admin/orders?status=paid', { cookie: admin.cookie })).body.orders.length, 0);
  assert.equal((await api(srv, 'GET', '/api/admin/orders?status=bogus', { cookie: admin.cookie })).status, 400);
});

test('каталог для админа отдаёт цены, клиенту закрыт', async () => {
  const res = await api(srv, 'GET', '/api/admin/catalog', { cookie: admin.cookie });
  assert.equal(res.body.products.find((p) => p.id === 'inner-value').price, 49);
});

test('клиентский интерфейс админки: переходы статусов совпадают с сервером', () => {
  const serverSource = readFileSync(join(root, 'server', 'admin.mjs'), 'utf8');
  for (const [status, next] of Object.entries(CLIENT_BOOKING_NEXT)) {
    const line = new RegExp(`${status}: \\[([^\\]]*)\\]`).exec(serverSource);
    assert.ok(line, `server transition for ${status}`);
    const serverNext = [...line[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
    assert.deepEqual(next, serverNext, status);
  }
});

test('админ-панель не строит HTML из строк: нет innerHTML и insertAdjacentHTML', () => {
  const script = readFileSync(join(root, 'admin', 'admin.js'), 'utf8');
  assert.equal(/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(script), false);
});

test('админ-панель не содержит инлайн-скриптов (совместимо с CSP)', () => {
  const html = readFileSync(join(root, 'admin', 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*>/gi)].map((m) => m[0]);
  assert.deepEqual(scripts, ['<script type="module" src="admin.js">']);
});

test('тексты ошибок админки показываются по коду', () => {
  assert.match(errorText('forbidden'), /прав/);
  assert.match(errorText('unknown_code'), /unknown_code/);
});
