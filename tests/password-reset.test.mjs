import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, PASSWORD } from './helpers/server.mjs';

function capturingMailer() {
  const sent = [];
  return { sent, send: async (message) => { sent.push(message); } };
}

function tokenFrom(message) {
  return /#\/reset\/([A-Za-z0-9_-]+)/.exec(message.text)[1];
}

test('восстановление: письмо уходит существующему аккаунту, ответ одинаковый для любого email', async () => {
  const mailer = capturingMailer();
  const srv = await startServer({ mailer });
  try {
    await registerClient(srv, 'lost@example.test');
    const known = await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'lost@example.test' } });
    const unknown = await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'nobody@example.test' } });
    assert.equal(known.status, 202);
    assert.deepEqual(known.body, unknown.body);
    assert.equal(mailer.sent.length, 1);
    assert.equal(mailer.sent[0].to, 'lost@example.test');
    assert.match(mailer.sent[0].text, /#\/reset\//);
  } finally {
    await srv.close();
  }
});

test('токен хранится только хешем и не попадает в ответ API', async () => {
  const mailer = capturingMailer();
  const srv = await startServer({ mailer });
  try {
    await registerClient(srv, 'hash@example.test');
    const res = await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'hash@example.test' } });
    const token = tokenFrom(mailer.sent[0]);
    assert.equal(JSON.stringify(res.body).includes(token), false);
    const rows = srv.db.prepare('SELECT token_hash FROM password_resets').all();
    assert.equal(rows.some((r) => r.token_hash === token), false);
  } finally {
    await srv.close();
  }
});

test('сброс пароля: новый пароль работает, старый нет, токен одноразовый', async () => {
  const mailer = capturingMailer();
  const srv = await startServer({ mailer });
  try {
    await registerClient(srv, 'reset@example.test');
    await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'reset@example.test' } });
    const token = tokenFrom(mailer.sent[0]);
    const newPassword = 'a-brand-new-passphrase';
    const ok = await api(srv, 'POST', '/api/auth/password/reset', { body: { token, password: newPassword } });
    assert.equal(ok.status, 200);
    const again = await api(srv, 'POST', '/api/auth/password/reset', { body: { token, password: 'another-passphrase-x' } });
    assert.equal(again.body.error, 'invalid_or_expired_token');
    assert.equal((await api(srv, 'POST', '/api/auth/login', { body: { email: 'reset@example.test', password: PASSWORD } })).status, 401);
    assert.equal((await api(srv, 'POST', '/api/auth/login', { body: { email: 'reset@example.test', password: newPassword } })).status, 200);
  } finally {
    await srv.close();
  }
});

test('сброс завершает все прежние сессии аккаунта', async () => {
  const mailer = capturingMailer();
  const srv = await startServer({ mailer });
  try {
    const user = await registerClient(srv, 'sessions@example.test');
    await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'sessions@example.test' } });
    const token = tokenFrom(mailer.sent[0]);
    await api(srv, 'POST', '/api/auth/password/reset', { body: { token, password: 'another-passphrase-y' } });
    assert.equal((await api(srv, 'GET', '/api/me', { cookie: user.cookie })).status, 401);
  } finally {
    await srv.close();
  }
});

test('просроченный токен не работает', async () => {
  const mailer = capturingMailer();
  let current = new Date('2026-10-16T10:00:00Z');
  const srv = await startServer({ mailer, now: () => current });
  try {
    await registerClient(srv, 'expired@example.test');
    await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'expired@example.test' } });
    const token = tokenFrom(mailer.sent[0]);
    current = new Date('2026-10-16T11:30:00Z');
    const res = await api(srv, 'POST', '/api/auth/password/reset', { body: { token, password: 'another-passphrase-z' } });
    assert.equal(res.body.error, 'invalid_or_expired_token');
  } finally {
    await srv.close();
  }
});

test('новый запрос делает предыдущий токен недействительным', async () => {
  const mailer = capturingMailer();
  const srv = await startServer({ mailer });
  try {
    await registerClient(srv, 'twice@example.test');
    await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'twice@example.test' } });
    const first = tokenFrom(mailer.sent[0]);
    await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'twice@example.test' } });
    const res = await api(srv, 'POST', '/api/auth/password/reset', { body: { token: first, password: 'another-passphrase-w' } });
    assert.equal(res.body.error, 'invalid_or_expired_token');
  } finally {
    await srv.close();
  }
});

test('короткий новый пароль и неверный токен отклоняются', async () => {
  const srv = await startServer({ mailer: capturingMailer() });
  try {
    const short = await api(srv, 'POST', '/api/auth/password/reset', { body: { token: 'x', password: 'short' } });
    assert.equal(short.body.error, 'password_too_short');
    const bad = await api(srv, 'POST', '/api/auth/password/reset', { body: { token: 'not-a-token', password: 'another-passphrase-v' } });
    assert.equal(bad.body.error, 'invalid_or_expired_token');
  } finally {
    await srv.close();
  }
});

test('без настроенной почты запрос не падает и не раскрывает причину', async () => {
  const srv = await startServer({ mailer: { send: async () => { throw new Error('mail_not_configured'); } } });
  try {
    await registerClient(srv, 'nomail@example.test');
    const res = await api(srv, 'POST', '/api/auth/password/request', { body: { email: 'nomail@example.test' } });
    assert.equal(res.status, 202);
    assert.equal(JSON.stringify(res.body).includes('mail'), false);
  } finally {
    await srv.close();
  }
});
