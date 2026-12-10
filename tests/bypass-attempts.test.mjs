// Попытки обойти авторизацию и получить чужие данные. Ожидаем отказ или игнорирование подмены.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let srv; let alice; let bob; let admin;

before(async () => {
  srv = await startServer();
  alice = await registerClient(srv, 'bypass-a@example.test');
  bob = await registerClient(srv, 'bypass-b@example.test');
  admin = await makeAdmin(srv, 'bypass-admin@example.test');
  await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: bob.cookie });
  await api(srv, 'POST', '/api/me/progress/free-guide/lessons/secret-l1', { cookie: bob.cookie, body: { done: true } });
  await api(srv, 'POST', '/api/me/exercises/diary', { cookie: bob.cookie, body: { answers: { note: 'ЧужойОтвет' } } });
});
after(async () => { await srv.close(); });

test('подмена пользователя через заголовки и тело запроса не работает', async () => {
  const headers = { 'X-User-Id': String(bob.id), 'X-Forwarded-User': String(bob.id) };
  const res = await fetch(`${srv.base}/api/me/progress`, { headers: { Origin: 'http://localhost:5173', ...headers } });
  assert.equal(res.status, 401);
  const withBody = await api(srv, 'GET', `/api/me/progress?userId=${bob.id}`, { cookie: alice.cookie });
  assert.deepEqual(withBody.body.progress, []);
  const post = await api(srv, 'POST', '/api/me/progress/free-guide/lessons/x1', { cookie: alice.cookie, body: { done: true, userId: bob.id } });
  assert.equal(post.status, 403);
});

test('чужая cookie сессии и поддельный токен не дают доступа', async () => {
  const forged = await api(srv, 'GET', '/api/me/exercises', { cookie: 'kp_session=' + 'A'.repeat(43) });
  assert.equal(forged.status, 401);
  const wrongName = await api(srv, 'GET', '/api/me/exercises', { cookie: `session=${bob.cookie.split('=')[1]}` });
  assert.equal(wrongName.status, 401);
});

test('клиент не получает чужой прогресс и ответы упражнений', async () => {
  const progress = await api(srv, 'GET', '/api/me/progress', { cookie: alice.cookie });
  assert.equal(JSON.stringify(progress.body).includes('secret-l1'), false);
  const results = await api(srv, 'GET', '/api/me/exercises', { cookie: alice.cookie });
  assert.equal(JSON.stringify(results.body).includes('ЧужойОтвет'), false);
  const adminDetail = await api(srv, 'GET', `/api/admin/customers/${bob.id}`, { cookie: alice.cookie });
  assert.equal(adminDetail.status, 403);
});

test('клиент не повышает себе роль и не меняет email через профиль', async () => {
  const res = await api(srv, 'PATCH', '/api/me', { cookie: alice.cookie, body: { role: 'admin', email: 'boss@example.test', name: 'Алиса' } });
  assert.equal(res.body.user.role, 'client');
  assert.equal(res.body.user.email, 'bypass-a@example.test');
  assert.equal((await api(srv, 'GET', '/api/admin/customers', { cookie: alice.cookie })).status, 403);
});

test('клиент не управляет продуктами, доступами и заявками', async () => {
  const cookie = alice.cookie;
  assert.equal((await api(srv, 'POST', '/api/admin/products', { cookie, body: { id: 'evil-course', type: 'video_lesson', title: 'x', price: 0 } })).status, 403);
  assert.equal((await api(srv, 'PATCH', '/api/admin/products/inner-value', { cookie, body: { price: 0, published: true } })).status, 403);
  assert.equal((await api(srv, 'POST', '/api/admin/access', { cookie, body: { userId: alice.id, productId: 'inner-value' } })).status, 403);
  assert.equal((await api(srv, 'GET', '/api/admin/contact-requests', { cookie })).status, 403);
  assert.equal((await api(srv, 'DELETE', `/api/admin/customers/${bob.id}`, { cookie, body: { confirm: 'DELETE' } })).status, 403);
});

test('платный курс нельзя открыть через бесплатный маршрут или прогресс', async () => {
  assert.equal((await api(srv, 'POST', '/api/products/inner-value/claim-free', { cookie: alice.cookie })).status, 403);
  assert.equal((await api(srv, 'POST', '/api/me/progress/inner-value/lessons/l1', { cookie: alice.cookie, body: { done: true } })).status, 403);
});

test('ответ сервера на попытку с чужим id в пути не раскрывает существование записи', async () => {
  const mine = await api(srv, 'PATCH', '/api/admin/bookings/999999', { cookie: admin.cookie, body: { status: 'confirmed' } });
  assert.equal(mine.status, 404);
  const asClient = await api(srv, 'PATCH', '/api/admin/bookings/999999', { cookie: alice.cookie, body: { status: 'confirmed' } });
  assert.equal(asClient.status, 403);
});

test('клиентский код не содержит localStorage-хранения прогресса и ответов', () => {
  const files = readdirSync(join(root, 'js'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => join('js', f));
  for (const file of files) {
    const source = readFileSync(join(root, file), 'utf8');
    assert.equal(/['"](progress|exercise-results|purchases|session)['"]/.test(source) && /readState|writeState/.test(source) && !file.endsWith('store.js') && !file.endsWith('i18n/index.js'), false, file);
  }
});
