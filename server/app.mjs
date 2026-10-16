// HTTP-приложение: маршрутизация, авторизация и клиентские функции. Админские маршруты — в server/admin.mjs.
import { randomBytes, randomUUID } from 'node:crypto';
import { HttpError, SECURITY_HEADERS, originAllowed, readJsonBody, logRequest, createAttemptLimiter } from './security.mjs';
import {
  hashPassword, verifyPassword, newSessionToken, hashToken, parseCookies, sessionCookie, clearSessionCookie,
  passwordProblem, SESSION_COOKIE,
} from './auth.mjs';
import { BASE_CURRENCY } from './catalog.mjs';
import { seedProducts, listPublicProducts, getPublishedProduct } from './products.mjs';
import { encryptNote, decryptNote } from './notes-crypto.mjs';
import { CONSENT_TYPES, publicationStatus, consentRecord } from '../js/compliance.js';
import { registerAdminRoutes } from './admin.mjs';
import { createMailer } from './mailer.mjs';
import { parseNotesKey } from './notes-crypto.mjs';
import { checkNotesKey } from './notes-guard.mjs';
import { registerIntakeAdminRoutes } from './intake.mjs';

export const LANGS = ['uk', 'ru', 'en', 'fr', 'es', 'pt', 'zh'];

export function createApp({ db, config, now = () => new Date(), mailer = createMailer(config) }) {
  const clock = { now: () => now().getTime() };
  const ctx = {
    db, config, now, mailer,
    limiter: createAttemptLimiter(clock),
    registerLimiter: createAttemptLimiter({ ...clock, max: config.registerMax }),
    contactLimiter: createAttemptLimiter({ ...clock, max: config.contactMax }),
    notesKey: config.notesKey ? parseNotesKey(config.notesKey) : null,
  };
  // Ключ проверяется до приёма запросов: несовпадение или потеря ключа останавливают запуск.
  checkNotesKey(db, ctx.notesKey);
  seedProducts(db, now());
  const routes = [];
  const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

  route('GET', '/api/health', () => ({ status: 200, body: { ok: true } }));
  route('GET', '/api/catalog', () => ({ status: 200, body: { products: listPublicProducts(db) } }));
  route('GET', '/api/me/progress', (req) => listProgress(ctx, req));
  route('POST', '/api/me/progress/:productId/lessons/:lessonId', (req, params) => setLessonDone(ctx, req, params));
  route('GET', '/api/me/exercises', (req) => listExerciseResults(ctx, req));
  route('POST', '/api/me/exercises/:exerciseId', (req, params) => saveExerciseResult(ctx, req, params));

  route('POST', '/api/auth/register', (req) => register(ctx, req));
  route('POST', '/api/auth/login', (req) => login(ctx, req));
  route('POST', '/api/auth/logout', (req) => logout(ctx, req));
  route('POST', '/api/auth/password/request', (req) => requestPasswordReset(ctx, req));
  route('POST', '/api/auth/password/reset', (req) => resetPassword(ctx, req));
  route('GET', '/api/auth/me', async (req) => ({ status: 200, body: { user: publicUser(await requireUser(ctx, req)) } }));

  route('GET', '/api/me', async (req) => ({ status: 200, body: { user: publicUser(await requireUser(ctx, req)) } }));
  route('PATCH', '/api/me', (req) => updateProfile(ctx, req));
  route('GET', '/api/me/access', (req) => listAccess(ctx, req));
  route('GET', '/api/me/access/:productId', (req, params) => checkAccess(ctx, req, params));
  route('POST', '/api/products/:productId/claim-free', (req, params) => claimFree(ctx, req, params));
  route('POST', '/api/orders', (req) => createOrder(ctx, req));
  route('GET', '/api/me/bookings', (req) => listBookings(ctx, req));
  route('POST', '/api/bookings', (req) => createBooking(ctx, req));
  route('GET', '/api/me/consents', (req) => listConsents(ctx, req));
  route('POST', '/api/me/consents', (req) => recordConsent(ctx, req));

  registerAdminRoutes(route, ctx, requireUser);
  registerIntakeAdminRoutes(route, ctx, (req) => requireAdminUser(ctx, req), clientIp);

  return async function handle(req, res) {
    const started = Date.now();
    const url = new URL(req.url, 'http://localhost');
    const requestId = randomUUID();
    let status = 500;
    try {
      if (!originAllowed(req, config.publicOrigin)) throw new HttpError(403, 'bad_origin');
      const match = matchRoute(routes, req.method, url.pathname);
      if (!match) throw new HttpError(404, 'not_found');
      const result = await match.route.handler(req, match.params);
      status = result.status;
      send(res, result.status, result.body, { 'X-Request-Id': requestId, ...(result.headers || {}) });
    } catch (error) {
      if (error instanceof HttpError) {
        status = error.status;
        send(res, error.status, { error: error.code, ...(error.details || {}) }, { 'X-Request-Id': requestId });
      } else {
        status = 500;
        console.error(JSON.stringify({ ts: now().toISOString(), level: 'error', requestId, message: error?.message || 'unknown' }));
        send(res, 500, { error: 'internal' }, { 'X-Request-Id': requestId });
      }
    } finally {
      logRequest({ requestId, method: req.method, path: url.pathname, status, ms: Date.now() - started });
    }
  };
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function matchRoute(routes, method, path) {
  for (const route of routes) {
    if (route.method !== method) continue;
    const names = [];
    const source = route.pattern.replace(/:([a-zA-Z]+)/g, (_, name) => {
      names.push(name);
      return '([^/]+)';
    });
    const m = new RegExp(`^${source}$`).exec(path);
    if (!m) continue;
    try {
      return { route, params: Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(m[i + 1])])) };
    } catch {
      return null;
    }
  }
  return null;
}

// Сессия: токен из cookie, в базе хранится только его хеш. Отключённый аккаунт и просроченная сессия не проходят.
export function sessionUser(ctx, req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  return ctx.db.prepare(`
    SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.disabled = 0
  `).get(hashToken(token), ctx.now().toISOString()) || null;
}

async function requireAdminUser(ctx, req) {
  const user = await requireUser(ctx, req);
  if (user.role !== 'admin') throw new HttpError(403, 'forbidden');
  return user;
}

export async function requireUser(ctx, req) {
  const user = sessionUser(ctx, req);
  if (!user) throw new HttpError(401, 'unauthenticated');
  return user;
}

function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role, name: user.name, phone: user.phone, createdAt: user.created_at };
}

function bookingDto(row) {
  return { id: row.id, serviceId: row.service_id, scheduledAt: row.scheduled_at, status: row.status, createdAt: row.created_at };
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{0,29}$/;
const VERSION = /^[a-z0-9.-]{1,20}$/;

function text(value, max, code) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, code);
  return value.trim();
}

function email(value) {
  if (typeof value !== 'string' || value.length > 254 || !EMAIL.test(value.trim())) throw new HttpError(400, 'invalid_email');
  return value.trim().toLowerCase();
}

function phone(value) {
  const result = text(value, 30, 'invalid_phone');
  if (!PHONE.test(result)) throw new HttpError(400, 'invalid_phone');
  return result;
}

async function sessionCookieFor(ctx, userId) {
  const token = newSessionToken();
  const created = ctx.now();
  const expires = new Date(created.getTime() + ctx.config.sessionDays * 86400000);
  ctx.db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), userId, created.toISOString(), expires.toISOString());
  return sessionCookie(token, { secure: ctx.config.cookieSecure, maxAgeDays: ctx.config.sessionDays });
}

async function register(ctx, req) {
  // Ограничение массовой регистрации: 10 попыток с одного адреса за 15 минут.
  const ipKey = `register|${clientIp(ctx, req)}`;
  if (ctx.registerLimiter.blocked(ipKey)) throw new HttpError(429, 'too_many_attempts');
  ctx.registerLimiter.fail(ipKey);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const address = email(body.email);
  const problem = passwordProblem(body.password);
  if (problem) throw new HttpError(400, problem);
  const name = text(body.name, 100, 'invalid_name');
  if (ctx.db.prepare('SELECT 1 FROM users WHERE email = ?').get(address)) throw new HttpError(409, 'email_taken');
  const timestamp = ctx.now().toISOString();
  const hash = await hashPassword(body.password);
  const info = ctx.db.prepare(`INSERT INTO users (email, password_hash, role, name, created_at, updated_at) VALUES (?, ?, 'client', ?, ?, ?)`)
    .run(address, hash, name, timestamp, timestamp);
  const user = ctx.db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  return { status: 201, body: { user: publicUser(user) }, headers: { 'Set-Cookie': await sessionCookieFor(ctx, user.id) } };
}

// Фиктивная проверка для несуществующего email: время ответа не выдаёт наличие аккаунта.
let dummyHash = null;
async function dummy() {
  dummyHash ??= await hashPassword(randomBytes(16).toString('hex'));
  return dummyHash;
}

async function login(ctx, req) {
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const address = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const key = `${clientIp(ctx, req)}|${address}`;
  if (ctx.limiter.blocked(key)) throw new HttpError(429, 'too_many_attempts');
  const user = address ? ctx.db.prepare('SELECT * FROM users WHERE email = ?').get(address) : null;
  const passwordOk = await verifyPassword(password, user ? user.password_hash : await dummy());
  if (!user || !passwordOk || user.disabled) {
    ctx.limiter.fail(key);
    throw new HttpError(401, 'invalid_credentials');
  }
  ctx.limiter.reset(key);
  return { status: 200, body: { user: publicUser(user) }, headers: { 'Set-Cookie': await sessionCookieFor(ctx, user.id) } };
}

// За прокси (Caddy) IP клиента — последний адрес в X-Forwarded-For. Без TRUST_PROXY заголовок не читаем.
function clientIp(ctx, req) {
  if (ctx.config.trustProxy) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (forwarded.length) return forwarded[forwarded.length - 1];
  }
  return req.socket.remoteAddress || 'unknown';
}

async function logout(ctx, req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (token) ctx.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  return { status: 200, body: { ok: true }, headers: { 'Set-Cookie': clearSessionCookie({ secure: ctx.config.cookieSecure }) } };
}

async function updateProfile(ctx, req) {
  const user = await requireUser(ctx, req);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const name = body.name === undefined ? user.name : text(body.name, 100, 'invalid_name');
  const phoneValue = body.phone === undefined ? user.phone : phone(body.phone);
  ctx.db.prepare('UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?').run(name, phoneValue, ctx.now().toISOString(), user.id);
  return { status: 200, body: { user: publicUser({ ...user, name, phone: phoneValue }) } };
}

async function listAccess(ctx, req) {
  const user = await requireUser(ctx, req);
  const rows = ctx.db.prepare('SELECT product_id, source, granted_at FROM access_grants WHERE user_id = ? AND revoked_at IS NULL').all(user.id);
  return { status: 200, body: { access: rows.map((r) => ({ productId: r.product_id, source: r.source, grantedAt: r.granted_at })) } };
}

async function checkAccess(ctx, req, params) {
  const user = await requireUser(ctx, req);
  const granted = ctx.db.prepare('SELECT 1 FROM access_grants WHERE user_id = ? AND product_id = ? AND revoked_at IS NULL').get(user.id, params.productId);
  if (!granted) throw new HttpError(403, 'no_access');
  return { status: 200, body: { granted: true, productId: params.productId } };
}

// Бесплатный материал выдаётся без оплаты. Платный — только через заказ и подтверждённую оплату.
async function claimFree(ctx, req, params) {
  const user = await requireUser(ctx, req);
  const product = getPublishedProduct(ctx.db, params.productId);
  if (!product || product.type === 'consultation') throw new HttpError(404, 'not_found');
  if (product.price !== 0) throw new HttpError(403, 'not_free');
  ctx.db.prepare(`INSERT INTO access_grants (user_id, product_id, source, granted_at) VALUES (?, ?, 'free', ?)
    ON CONFLICT (user_id, product_id) DO NOTHING`).run(user.id, product.id, ctx.now().toISOString());
  return { status: 201, body: { granted: true, productId: product.id } };
}

// Заказ создаётся со статусом not_paid. Оплаты пока нет, поэтому доступ не выдаётся и ответ 503.
async function createOrder(ctx, req) {
  const user = await requireUser(ctx, req);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const product = getPublishedProduct(ctx.db, typeof body.productId === 'string' ? body.productId : '');
  if (!product) throw new HttpError(404, 'not_found');
  if (product.type === 'consultation') throw new HttpError(409, 'use_booking');
  if (product.price === null) throw new HttpError(409, 'not_for_sale');
  if (product.price === 0) throw new HttpError(409, 'free_product');
  const owned = ctx.db.prepare('SELECT 1 FROM access_grants WHERE user_id = ? AND product_id = ? AND revoked_at IS NULL').get(user.id, product.id);
  if (owned) throw new HttpError(409, 'already_owned');
  let order = ctx.db.prepare(`SELECT * FROM orders WHERE user_id = ? AND product_id = ? AND payment_status = 'not_paid' ORDER BY id DESC LIMIT 1`).get(user.id, product.id);
  if (!order) {
    const info = ctx.db.prepare(`INSERT INTO orders (user_id, product_id, amount, currency, payment_status, created_at) VALUES (?, ?, ?, ?, 'not_paid', ?)`)
      .run(user.id, product.id, product.price, BASE_CURRENCY, ctx.now().toISOString());
    order = ctx.db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(info.lastInsertRowid));
  }
  return {
    status: 503,
    body: { error: 'payment_unavailable', order: { id: order.id, productId: order.product_id, amount: order.amount, currency: order.currency, status: order.payment_status } },
  };
}

async function listBookings(ctx, req) {
  const user = await requireUser(ctx, req);
  const rows = ctx.db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY scheduled_at').all(user.id);
  return { status: 200, body: { bookings: rows.map(bookingDto) } };
}

// Запись на консультацию идёт только если гейт публикации открыт для рынка сервера.
async function createBooking(ctx, req) {
  const user = await requireUser(ctx, req);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const product = getPublishedProduct(ctx.db, typeof body.serviceId === 'string' ? body.serviceId : '');
  if (!product || product.type !== 'consultation') throw new HttpError(400, 'invalid_service');
  const decision = publicationStatus('consultation', ctx.config.market, undefined, { ageRulesConfirmed: ctx.config.ageRulesConfirmed });
  if (!decision.allowed) throw new HttpError(409, 'service_unavailable', { reason: decision.reason });
  const when = typeof body.scheduledAt === 'string' ? new Date(body.scheduledAt) : null;
  if (!when || Number.isNaN(when.getTime()) || when.getTime() <= ctx.now().getTime()) throw new HttpError(400, 'invalid_schedule');
  const timestamp = ctx.now().toISOString();
  const info = ctx.db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at) VALUES (?, ?, ?, 'requested', ?, ?)`)
    .run(user.id, product.id, when.toISOString(), timestamp, timestamp);
  const row = ctx.db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(info.lastInsertRowid));
  return { status: 201, body: { booking: bookingDto(row) } };
}

async function listConsents(ctx, req) {
  const user = await requireUser(ctx, req);
  const rows = ctx.db.prepare('SELECT consent_type, status, text_version, language, recorded_at FROM consents WHERE user_id = ? ORDER BY id').all(user.id);
  return { status: 200, body: { consents: rows.map((r) => ({ type: r.consent_type, status: r.status, textVersion: r.text_version, language: r.language, recordedAt: r.recorded_at })) } };
}

// Согласия не выдаются по умолчанию: запись появляется только после действия пользователя.
async function recordConsent(ctx, req) {
  const user = await requireUser(ctx, req);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  if (!CONSENT_TYPES.includes(body.type)) throw new HttpError(400, 'invalid_consent_type');
  if (typeof body.granted !== 'boolean') throw new HttpError(400, 'granted_required');
  if (typeof body.textVersion !== 'string' || !VERSION.test(body.textVersion)) throw new HttpError(400, 'invalid_text_version');
  if (!LANGS.includes(body.language)) throw new HttpError(400, 'invalid_language');
  const record = consentRecord({ customerId: user.id, type: body.type, granted: body.granted, textVersion: body.textVersion, language: body.language, now: ctx.now() });
  ctx.db.prepare('INSERT INTO consents (user_id, consent_type, status, text_version, language, recorded_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(record.customer_id, record.consent_type, record.status, record.text_version, record.language, record.recorded_at);
  return { status: 201, body: { consent: { type: record.consent_type, status: record.status, textVersion: record.text_version, language: record.language, recordedAt: record.recorded_at } } };
}

// Запрос восстановления. Ответ одинаковый для любого email, чтобы не раскрывать наличие аккаунта.
// Письмо уходит только существующему активному аккаунту. Токен в письме передаётся во фрагменте (#), он не попадает в журналы.
async function requestPasswordReset(ctx, req) {
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const address = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const accepted = { status: 202, body: { ok: true } };
  if (!address || address.length > 254) return accepted;
  const key = `reset|${address}`;
  if (ctx.limiter.blocked(key)) return accepted;
  ctx.limiter.fail(key);
  const user = ctx.db.prepare('SELECT * FROM users WHERE email = ? AND disabled = 0').get(address);
  if (!user) return accepted;
  const token = newSessionToken();
  const created = ctx.now();
  const expires = new Date(created.getTime() + ctx.config.resetMinutes * 60000);
  ctx.db.prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').run(created.toISOString(), user.id);
  ctx.db.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), user.id, created.toISOString(), expires.toISOString());
  try {
    await ctx.mailer.send({
      to: user.email,
      subject: 'Восстановление пароля',
      text: `Чтобы задать новый пароль, откройте ссылку (действует ${ctx.config.resetMinutes} минут):\n${ctx.config.publicOrigin}/#/reset/${token}\n\nЕсли вы не запрашивали восстановление, проигнорируйте письмо.`,
    });
  } catch (error) {
    // Причину пишем без адреса и токена.
    console.error(JSON.stringify({ ts: ctx.now().toISOString(), level: 'error', message: 'reset_mail_failed', reason: error.message }));
  }
  return accepted;
}

// Одноразовый токен: после использования или истечения срока не работает. Все сессии аккаунта завершаются.
async function resetPassword(ctx, req) {
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const token = typeof body.token === 'string' && body.token.length <= 100 ? body.token : '';
  const problem = passwordProblem(body.password);
  if (problem) throw new HttpError(400, problem);
  const row = token ? ctx.db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(hashToken(token)) : null;
  const nowIso = ctx.now().toISOString();
  if (!row || row.used_at || row.expires_at <= nowIso) throw new HttpError(400, 'invalid_or_expired_token');
  const user = ctx.db.prepare('SELECT * FROM users WHERE id = ? AND disabled = 0').get(row.user_id);
  if (!user) throw new HttpError(400, 'invalid_or_expired_token');
  const hash = await hashPassword(body.password);
  ctx.db.exec('BEGIN');
  try {
    ctx.db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(hash, nowIso, user.id);
    ctx.db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').run(nowIso, row.token_hash);
    ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    ctx.db.exec('COMMIT');
  } catch (error) {
    ctx.db.exec('ROLLBACK');
    throw error;
  }
  return { status: 200, body: { ok: true }, headers: { 'Set-Cookie': clearSessionCookie({ secure: ctx.config.cookieSecure }) } };
}

// Прогресс и упражнения. Всё привязано к сессии: чужой прогресс и чужие ответы недоступны.
const LESSON_ID = /^[a-z0-9-]{1,60}$/;
const EXERCISE_ID = /^[a-z0-9-]{1,60}$/;
const ANSWER_KEY = /^[a-z0-9_-]{1,40}$/;

async function requireGrant(ctx, user, productId) {
  const granted = ctx.db.prepare('SELECT 1 FROM access_grants WHERE user_id = ? AND product_id = ? AND revoked_at IS NULL').get(user.id, productId);
  if (!granted) throw new HttpError(403, 'no_access');
}

async function listProgress(ctx, req) {
  const user = await requireUser(ctx, req);
  const rows = ctx.db.prepare('SELECT product_id, lesson_id, done, updated_at FROM lesson_progress WHERE user_id = ? ORDER BY product_id, lesson_id').all(user.id);
  return { status: 200, body: { progress: rows.map((r) => ({ productId: r.product_id, lessonId: r.lesson_id, done: r.done === 1, updatedAt: r.updated_at })) } };
}

async function setLessonDone(ctx, req, params) {
  const user = await requireUser(ctx, req);
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  if (!LESSON_ID.test(params.lessonId)) throw new HttpError(400, 'invalid_lesson');
  if (typeof body.done !== 'boolean') throw new HttpError(400, 'done_required');
  const product = getPublishedProduct(ctx.db, params.productId);
  if (!product || product.type !== 'video_lesson') throw new HttpError(404, 'not_found');
  await requireGrant(ctx, user, product.id);
  ctx.db.prepare(`INSERT INTO lesson_progress (user_id, product_id, lesson_id, done, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, product_id, lesson_id) DO UPDATE SET done = excluded.done, updated_at = excluded.updated_at`)
    .run(user.id, product.id, params.lessonId, body.done ? 1 : 0, ctx.now().toISOString());
  return { status: 200, body: { ok: true, done: body.done } };
}

async function listExerciseResults(ctx, req) {
  const user = await requireUser(ctx, req);
  const rows = ctx.db.prepare('SELECT id, exercise_id, answers, created_at FROM exercise_results WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(user.id);
  if (!rows.length) return { status: 200, body: { results: [] } };
  if (!ctx.notesKey) throw new HttpError(503, 'secure_storage_unavailable');
  const results = rows.map((r) => ({ id: r.id, exerciseId: r.exercise_id, answers: JSON.parse(decryptNote(ctx.notesKey, r.answers)), createdAt: r.created_at }));
  return { status: 200, body: { results } };
}

// Ответы хранятся только в зашифрованном виде. Без ключа сохранение отключено, а не идёт открытым текстом.
async function saveExerciseResult(ctx, req, params) {
  const user = await requireUser(ctx, req);
  if (!EXERCISE_ID.test(params.exerciseId)) throw new HttpError(400, 'invalid_exercise');
  if (!ctx.notesKey) throw new HttpError(503, 'secure_storage_unavailable');
  const body = await readJsonBody(req, ctx.config.bodyLimitBytes);
  const answers = body.answers;
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new HttpError(400, 'invalid_answers');
  const entries = Object.entries(answers);
  if (entries.length > 20) throw new HttpError(400, 'too_many_answers');
  for (const [key, value] of entries) {
    if (!ANSWER_KEY.test(key)) throw new HttpError(400, 'invalid_answer_key');
    const ok = (typeof value === 'string' && value.length <= 2000) || (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean';
    if (!ok) throw new HttpError(400, 'invalid_answer_value');
  }
  const info = ctx.db.prepare('INSERT INTO exercise_results (user_id, exercise_id, answers, created_at) VALUES (?, ?, ?, ?)')
    .run(user.id, params.exerciseId, encryptNote(ctx.notesKey, JSON.stringify(Object.fromEntries(entries))), ctx.now().toISOString());
  return { status: 201, body: { id: Number(info.lastInsertRowid) } };
}
