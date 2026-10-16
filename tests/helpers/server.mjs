// Общие помощники серверных тестов: запуск приложения на случайном порту с памятью вместо файла.
import { createServer } from 'node:http';
import { openDb } from '../../server/db.mjs';
import { createApp } from '../../server/app.mjs';
import { createAdmin } from '../../server/bootstrap.mjs';
import { randomBytes } from 'node:crypto';

export const ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'correct-horse-battery';

export function testConfig(overrides = {}) {
  return {
    port: 0, host: '127.0.0.1', dbPath: ':memory:', publicOrigin: ORIGIN, cookieSecure: false,
    trustProxy: false, market: null, sessionDays: 14, bodyLimitBytes: 16 * 1024, resetMinutes: 60,
    mailApiUrl: '', mailApiKey: '', mailFrom: 'test@example.test',
    notesKey: randomBytes(32).toString('base64'), registerMax: 100000, contactMax: 100000, ...overrides,
  };
}

export async function startServer({ mailer, now, config } = {}) {
  const db = openDb(':memory:');
  const app = createApp({ db, config: testConfig(config), now, mailer: mailer ?? { send: async () => {} } });
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    db,
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
      db.close();
    }),
  };
}

// Запрос с Origin и cookie. Возвращает { status, body, headers, cookie }.
export async function api(srv, method, path, { body, cookie, origin = ORIGIN, raw, contentType = 'application/json' } = {}) {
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
    cookie: setCookie && setCookie.includes('kp_session=') && !setCookie.includes('Max-Age=0') ? setCookie.split(';')[0] : null,
  };
}

export async function registerClient(srv, email, password = PASSWORD) {
  const res = await api(srv, 'POST', '/api/auth/register', { body: { email, password, name: 'Тест' } });
  if (res.status !== 201) throw new Error(`register failed: ${res.status}`);
  return { cookie: res.cookie, id: res.body.user.id, email };
}

export async function makeAdmin(srv, email) {
  const admin = await createAdmin(srv.db, { email, password: PASSWORD });
  const res = await api(srv, 'POST', '/api/auth/login', { body: { email, password: PASSWORD } });
  return { cookie: res.cookie, id: admin.id };
}
