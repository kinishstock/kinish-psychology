import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, SCHEMA_VERSION } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createAttemptLimiter, logRequest, originAllowed } from '../server/security.mjs';
import { createBackup, verifyBackup, restoreBackup } from '../server/backup.mjs';
import { createAdmin } from '../server/bootstrap.mjs';
import { randomBytes } from 'node:crypto';

const ORIGIN = 'http://localhost:5173';
const PASSWORD = 'correct-horse-battery';

async function startServer() {
  const db = openDb(':memory:');
  const config = {
    port: 0, host: '127.0.0.1', dbPath: ':memory:', publicOrigin: ORIGIN, cookieSecure: false,
    trustProxy: false, market: null, sessionDays: 14, bodyLimitBytes: 16 * 1024,
    notesKey: randomBytes(32).toString('base64'), registerMax: 100000,
  };
  const server = createServer(createApp({ db, config }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    db,
    base,
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
      db.close();
    }),
  };
}

// Запрос с Origin и (опционально) cookie сессии. Возвращает { status, body, headers, cookie }.
async function api(srv, method, path, { body, cookie, origin = ORIGIN, raw, contentType = 'application/json' } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = contentType;
  const response = await fetch(srv.base + path, {
    method,
    headers,
    body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const setCookie = response.headers.get('set-cookie');
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    headers: response.headers,
    cookie: setCookie ? setCookie.split(';')[0] : null,
  };
}

async function registerClient(srv, email) {
  const res = await api(srv, 'POST', '/api/auth/register', { body: { email, password: PASSWORD, name: 'Тест' } });
  assert.equal(res.status, 201);
  return { cookie: res.cookie, id: res.body.user.id };
}

async function makeAdmin(srv, email) {
  const admin = await createAdmin(srv.db, { email, password: PASSWORD });
  const res = await api(srv, 'POST', '/api/auth/login', { body: { email, password: PASSWORD } });
  assert.equal(res.status, 200);
  return { cookie: res.cookie, id: admin.id };
}

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

test('миграции доводят схему до актуальной версии', () => {
  assert.equal(srv.db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
});

test('ответы содержат CSP, nosniff и запрет фреймов', async () => {
  const res = await api(srv, 'GET', '/api/health');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('запросы, меняющие данные, без своего Origin отклоняются', async () => {
  const none = await api(srv, 'POST', '/api/auth/logout', { origin: null });
  assert.equal(none.status, 403);
  assert.equal(none.body.error, 'bad_origin');
  const foreign = await api(srv, 'POST', '/api/auth/logout', { origin: 'https://evil.example' });
  assert.equal(foreign.status, 403);
  assert.equal(originAllowed({ method: 'GET', headers: {} }, ORIGIN), true);
});

test('регистрация: cookie сессии HttpOnly, пароль не возвращается, дубликат отклоняется', async () => {
  const res = await api(srv, 'POST', '/api/auth/register', { body: { email: 'reg@example.test', password: PASSWORD } });
  assert.equal(res.status, 201);
  assert.match(res.headers.get('set-cookie'), /HttpOnly/);
  assert.match(res.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal(res.body.user.role, 'client');
  assert.equal(JSON.stringify(res.body).includes('password'), false);
  const dup = await api(srv, 'POST', '/api/auth/register', { body: { email: 'REG@example.test', password: PASSWORD } });
  assert.equal(dup.status, 409);
});

test('короткий пароль и неверный email отклоняются', async () => {
  const short = await api(srv, 'POST', '/api/auth/register', { body: { email: 'short@example.test', password: 'short' } });
  assert.equal(short.body.error, 'password_too_short');
  const bad = await api(srv, 'POST', '/api/auth/register', { body: { email: 'not-an-email', password: PASSWORD } });
  assert.equal(bad.body.error, 'invalid_email');
});

test('в базе хранится хеш токена, а не сам токен', async () => {
  const user = await registerClient(srv, 'hash@example.test');
  const token = user.cookie.split('=')[1];
  const rows = srv.db.prepare('SELECT token_hash FROM sessions WHERE user_id = ?').all(user.id);
  assert.ok(rows.length >= 1);
  assert.equal(rows.some((r) => r.token_hash === token), false);
});

test('вход: неверный пароль даёт общую ошибку, пять неудач блокируют попытки', async () => {
  await registerClient(srv, 'limit@example.test');
  const bad = await api(srv, 'POST', '/api/auth/login', { body: { email: 'limit@example.test', password: 'wrong-password-here' } });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.error, 'invalid_credentials');
  for (let i = 0; i < 4; i += 1) {
    await api(srv, 'POST', '/api/auth/login', { body: { email: 'limit@example.test', password: 'wrong-password-here' } });
  }
  const blocked = await api(srv, 'POST', '/api/auth/login', { body: { email: 'limit@example.test', password: PASSWORD } });
  assert.equal(blocked.status, 429);
});

test('выход завершает сессию: та же cookie больше не работает', async () => {
  const user = await registerClient(srv, 'logout@example.test');
  assert.equal((await api(srv, 'GET', '/api/auth/me', { cookie: user.cookie })).status, 200);
  await api(srv, 'POST', '/api/auth/logout', { cookie: user.cookie });
  assert.equal((await api(srv, 'GET', '/api/auth/me', { cookie: user.cookie })).status, 401);
});

test('без сессии закрытые маршруты возвращают 401', async () => {
  assert.equal((await api(srv, 'GET', '/api/me')).status, 401);
  assert.equal((await api(srv, 'GET', '/api/admin/customers')).status, 401);
});

test('клиент не видит записи и доступы другого клиента', async () => {
  const a = await registerClient(srv, 'owner-a@example.test');
  const b = await registerClient(srv, 'owner-b@example.test');
  srv.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at)
    VALUES (?, 'individual-consultation', '2030-01-01T10:00:00.000Z', 'requested', 't', 't')`).run(b.id);
  const mine = await api(srv, 'GET', '/api/me/bookings', { cookie: a.cookie });
  assert.deepEqual(mine.body.bookings, []);
  const access = await api(srv, 'GET', '/api/me/access', { cookie: a.cookie });
  assert.deepEqual(access.body.access, []);
});

test('клиент получает 403 на административные маршруты', async () => {
  const client = await registerClient(srv, 'notadmin@example.test');
  const res = await api(srv, 'GET', '/api/admin/customers', { cookie: client.cookie });
  assert.equal(res.status, 403);
});

test('администратор видит клиентов, заметки и журнал без текста заметки', async () => {
  const admin = await makeAdmin(srv, 'boss@example.test');
  const client = await registerClient(srv, 'patient@example.test');
  const secretNote = 'Секретная заметка о ситуации клиента';
  const note = await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: secretNote } });
  assert.equal(note.status, 201);
  const list = await api(srv, 'GET', '/api/admin/customers?q=patient', { cookie: admin.cookie });
  assert.equal(list.body.customers.length, 1);
  assert.equal(list.body.customers[0].email, 'patient@example.test');
  const detail = await api(srv, 'GET', `/api/admin/customers/${client.id}`, { cookie: admin.cookie });
  assert.equal(detail.body.notes[0].body, secretNote);
  const audit = srv.db.prepare('SELECT target FROM audit_log').all().map((r) => r.target).join(' ');
  assert.equal(audit.includes(secretNote), false);
  assert.equal(audit.includes('patient@example.test'), false);
});

test('администратор не видит и не удаляет других администраторов', async () => {
  const admin = await makeAdmin(srv, 'boss2@example.test');
  const other = await makeAdmin(srv, 'boss3@example.test');
  const res = await api(srv, 'DELETE', `/api/admin/customers/${other.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(res.status, 404);
});

test('удаление клиента требует подтверждения', async () => {
  const admin = await makeAdmin(srv, 'boss4@example.test');
  const client = await registerClient(srv, 'todelete@example.test');
  const no = await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: {} });
  assert.equal(no.body.error, 'confirmation_required');
  const yes = await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
  assert.equal(yes.status, 200);
  assert.equal((await api(srv, 'GET', '/api/auth/me', { cookie: client.cookie })).status, 401);
});

test('статусы записей меняются только по допустимым переходам', async () => {
  const admin = await makeAdmin(srv, 'boss5@example.test');
  const client = await registerClient(srv, 'booked@example.test');
  const info = srv.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at)
    VALUES (?, 'individual-consultation', '2030-01-01T10:00:00.000Z', 'requested', 't', 't')`).run(client.id);
  const bookingId = Number(info.lastInsertRowid);
  const skip = await api(srv, 'PATCH', `/api/admin/bookings/${bookingId}`, { cookie: admin.cookie, body: { status: 'completed' } });
  assert.equal(skip.status, 409);
  const ok = await api(srv, 'PATCH', `/api/admin/bookings/${bookingId}`, { cookie: admin.cookie, body: { status: 'confirmed' } });
  assert.equal(ok.body.booking.status, 'confirmed');
});

test('консультация не открывается: гейт публикации закрыт для рынка сервера', async () => {
  const client = await registerClient(srv, 'gate@example.test');
  const res = await api(srv, 'POST', '/api/bookings', {
    cookie: client.cookie, body: { serviceId: 'individual-consultation', scheduledAt: '2030-01-01T10:00:00.000Z' },
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'service_unavailable');
  assert.equal(res.body.reason, 'unknown_market');
});

test('бесплатный материал выдаётся, платный без оплаты — нет', async () => {
  const client = await registerClient(srv, 'free@example.test');
  const free = await api(srv, 'POST', '/api/products/free-guide/claim-free', { cookie: client.cookie });
  assert.equal(free.status, 201);
  assert.equal((await api(srv, 'GET', '/api/me/access/free-guide', { cookie: client.cookie })).status, 200);
  const paidClaim = await api(srv, 'POST', '/api/products/inner-value/claim-free', { cookie: client.cookie });
  assert.equal(paidClaim.body.error, 'not_free');
  assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: client.cookie })).status, 403);
});

test('заказ платного курса: 503 без доступа, цена берётся с сервера, повтор не плодит заказы', async () => {
  const client = await registerClient(srv, 'buyer@example.test');
  const first = await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value' } });
  assert.equal(first.status, 503);
  assert.equal(first.body.error, 'payment_unavailable');
  assert.equal(first.body.order.amount, 49);
  assert.equal(first.body.order.status, 'not_paid');
  const second = await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value' } });
  assert.equal(second.body.order.id, first.body.order.id);
  assert.equal((await api(srv, 'GET', '/api/me/access/inner-value', { cookie: client.cookie })).status, 403);
});

test('заказ не принимает произвольную цену из запроса', async () => {
  const client = await registerClient(srv, 'price@example.test');
  const res = await api(srv, 'POST', '/api/orders', { cookie: client.cookie, body: { productId: 'inner-value', price: 1 } });
  assert.equal(res.body.order.amount, 49);
});

test('согласия не выдаются по умолчанию, маркетинг фиксируется только по действию', async () => {
  const client = await registerClient(srv, 'consent@example.test');
  const before = await api(srv, 'GET', '/api/me/consents', { cookie: client.cookie });
  assert.deepEqual(before.body.consents, []);
  const bad = await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, body: { type: 'recording', granted: true, textVersion: 'v1', language: 'uk' } });
  assert.equal(bad.body.error, 'invalid_consent_type');
  const ok = await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, body: { type: 'marketing', granted: true, textVersion: 'v1', language: 'uk' } });
  assert.equal(ok.status, 201);
  const withdraw = await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, body: { type: 'marketing', granted: false, textVersion: 'v1', language: 'uk' } });
  assert.equal(withdraw.body.consent.status, 'withdrawn');
  const history = await api(srv, 'GET', '/api/me/consents', { cookie: client.cookie });
  assert.deepEqual(history.body.consents.map((c) => c.status), ['granted', 'withdrawn']);
});

test('профиль: телефон проверяется, email не меняется через профиль', async () => {
  const client = await registerClient(srv, 'profile@example.test');
  const bad = await api(srv, 'PATCH', '/api/me', { cookie: client.cookie, body: { phone: 'abc' } });
  assert.equal(bad.body.error, 'invalid_phone');
  const ok = await api(srv, 'PATCH', '/api/me', { cookie: client.cookie, body: { phone: '+380 50 123 45 67', email: 'other@example.test' } });
  assert.equal(ok.body.user.email, 'profile@example.test');
});

test('тело больше лимита отклоняется, не JSON — тоже', async () => {
  const client = await registerClient(srv, 'body@example.test');
  const big = await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, raw: 'x'.repeat(20000) });
  assert.equal(big.status, 413);
  const text = await api(srv, 'POST', '/api/me/consents', { cookie: client.cookie, raw: 'hello', contentType: 'text/plain' });
  assert.equal(text.status, 415);
});

test('неизвестный маршрут возвращает 404', async () => {
  assert.equal((await api(srv, 'GET', '/api/nope')).status, 404);
});

test('журнал запросов не содержит тела и cookie', () => {
  const lines = [];
  logRequest({ requestId: 'r1', method: 'POST', path: '/api/auth/login', status: 401, ms: 3 }, { write: (s) => lines.push(s) });
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry).sort(), ['method', 'ms', 'path', 'requestId', 'status', 'ts']);
});

test('ограничитель попыток сбрасывается после окна', () => {
  let t = 0;
  const limiter = createAttemptLimiter({ max: 2, windowMs: 1000, now: () => t });
  limiter.fail('k'); limiter.fail('k');
  assert.equal(limiter.blocked('k'), true);
  t = 1500;
  assert.equal(limiter.blocked('k'), false);
});

test('резервная копия: создаётся, проверяется, восстанавливается во временный файл', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-test-'));
  try {
    const { randomBytes } = await import('node:crypto');
    const key = randomBytes(32);
    const file = createBackup(srv.db, join(dir, 'bk'), new Date(), { key });
    const check = verifyBackup(file, { key });
    assert.equal(check.ok, true);
    assert.equal(check.counts.users > 0, true);
    const target = join(dir, 'restored.db');
    const restored = restoreBackup(file, target, { key });
    assert.deepEqual(restored.counts, check.counts);
    assert.throws(() => restoreBackup(file, target, { key }), /target_exists/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('создание администратора: короткий пароль и дубликат отклоняются', async () => {
  await assert.rejects(createAdmin(srv.db, { email: 'x@example.test', password: 'short' }), /password_too_short/);
  await createAdmin(srv.db, { email: 'once@example.test', password: PASSWORD });
  await assert.rejects(createAdmin(srv.db, { email: 'once@example.test', password: PASSWORD }), /email_taken/);
});
