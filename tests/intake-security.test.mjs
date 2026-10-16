import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';
import { buildIntakePayload, sendIntake } from '../js/intake-client.js';

const good = { name: 'Анна', email: 'anna@example.test', channel: 'email', consent: true, textVersion: 'v1', language: 'ru' };

test('клиентский payload не содержит полей с текстом обращения', () => {
  const payload = buildIntakePayload({ name: 'A', email: 'a@example.test', consent: true, language: 'uk', phone: '' });
  assert.deepEqual(Object.keys(payload).sort(), ['channel', 'consent', 'email', 'language', 'name', 'phone', 'preferredSlot', 'textVersion']);
  assert.equal('message' in payload, false);
  assert.equal('notes' in payload, false);
});

test('sendIntake отправляет JSON на API и бросает код ошибки сервера', async () => {
  const calls = [];
  const ok = await sendIntake({ a: 1 }, async (url, init) => { calls.push({ url, init }); return { ok: true, status: 201 }; });
  assert.equal(ok, true);
  assert.equal(calls[0].url, '/api/contact-requests');
  assert.equal(calls[0].init.method, 'POST');
  await assert.rejects(sendIntake({}, async () => ({ ok: false, status: 400, json: async () => ({ error: 'consent_required' }) })), /consent_required/);
});

test('заявка сохраняется без текста обращения: лишнее поле message игнорируется', async () => {
  const srv = await startServer();
  try {
    const res = await api(srv, 'POST', '/api/contact-requests', { body: { ...good, message: 'Секретный текст о проблеме' } });
    assert.equal(res.status, 201);
    assert.equal(JSON.stringify(res.body).includes('Секретный'), false);
    const row = srv.db.prepare('SELECT * FROM contact_requests').get();
    const dump = JSON.stringify(row);
    assert.equal(dump.includes('Секретный'), false);
    assert.equal(row.email, 'anna@example.test');
    assert.equal(row.consent_version, 'v1');
  } finally {
    await srv.close();
  }
});

test('без согласия, без контакта и с неверным каналом заявка отклоняется', async () => {
  const srv = await startServer();
  try {
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: { ...good, consent: false } })).body.error, 'consent_required');
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: { ...good, email: '', phone: '' } })).body.error, 'contact_required');
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: { ...good, channel: 'fax' } })).body.error, 'invalid_channel');
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: { ...good, language: 'de' } })).body.error, 'invalid_language');
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM contact_requests').get().n, 0);
  } finally {
    await srv.close();
  }
});

test('заявка с сайта требует Origin и не требует сессии', async () => {
  const srv = await startServer();
  try {
    const res = await api(srv, 'POST', '/api/contact-requests', { body: good, origin: 'https://evil.example' });
    assert.equal(res.status, 403);
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: good })).status, 201);
  } finally {
    await srv.close();
  }
});

test('частота заявок ограничена', async () => {
  const srv = await startServer({ config: { contactMax: 3 } });
  try {
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: { ...good, consent: false } })).status, 400);
    }
    assert.equal((await api(srv, 'POST', '/api/contact-requests', { body: good })).status, 429);
  } finally {
    await srv.close();
  }
});

test('заявки видит только администратор, клиент и гость — нет', async () => {
  const srv = await startServer();
  try {
    await api(srv, 'POST', '/api/contact-requests', { body: good });
    const client = await registerClient(srv, 'intake-client@example.test');
    const admin = await makeAdmin(srv, 'intake-admin@example.test');
    assert.equal((await api(srv, 'GET', '/api/admin/contact-requests')).status, 401);
    assert.equal((await api(srv, 'GET', '/api/admin/contact-requests', { cookie: client.cookie })).status, 403);
    const list = await api(srv, 'GET', '/api/admin/contact-requests', { cookie: admin.cookie });
    assert.equal(list.body.requests.length, 1);
    const id = list.body.requests[0].id;
    const patch = await api(srv, 'PATCH', `/api/admin/contact-requests/${id}`, { cookie: admin.cookie, body: { status: 'contacted' } });
    assert.equal(patch.body.request.status, 'contacted');
    assert.equal((await api(srv, 'PATCH', `/api/admin/contact-requests/${id}`, { cookie: admin.cookie, body: { status: 'bogus' } })).status, 400);
    assert.equal((await api(srv, 'DELETE', `/api/admin/contact-requests/${id}`, { cookie: admin.cookie, body: {} })).body.error, 'confirmation_required');
    assert.equal((await api(srv, 'DELETE', `/api/admin/contact-requests/${id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } })).status, 200);
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM contact_requests').get().n, 0);
  } finally {
    await srv.close();
  }
});
