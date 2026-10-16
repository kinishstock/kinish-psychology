import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { startServer, api, registerClient, makeAdmin } from './helpers/server.mjs';
import { parseNotesKey, encryptNote, decryptNote } from '../server/notes-crypto.mjs';

test('битые процентные кодировки в cookie и пути дают 401 и 404, а не 500', async () => {
  const srv = await startServer();
  try {
    assert.equal((await api(srv, 'GET', '/api/me', { cookie: 'kp_session=%E0%A4%A' })).status, 401);
    const admin = await makeAdmin(srv, 'enc@example.test');
    assert.equal((await api(srv, 'GET', '/api/admin/customers/%E0%A4%A', { cookie: admin.cookie })).status, 404);
  } finally {
    await srv.close();
  }
});

test('регистрация ограничена: после 10 попыток с одного адреса отказ', async () => {
  const srv = await startServer({ config: { registerMax: 10 } });
  try {
    for (let i = 0; i < 10; i += 1) {
      const res = await api(srv, 'POST', '/api/auth/register', { body: { email: 'bad', password: 'x' } });
      assert.equal(res.status, 400);
    }
    const blocked = await api(srv, 'POST', '/api/auth/register', { body: { email: 'ok@example.test', password: 'correct-horse-battery' } });
    assert.equal(blocked.status, 429);
  } finally {
    await srv.close();
  }
});

test('заметки шифруются в базе: открытого текста в таблице нет, через API читаются', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'notes-admin@example.test');
    const client = await registerClient(srv, 'notes-client@example.test');
    const secret = 'Конфиденциальная заметка о запросе клиента';
    const res = await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: secret } });
    assert.equal(res.status, 201);
    const raw = srv.db.prepare('SELECT body FROM crm_notes').all().map((r) => r.body).join(' ');
    assert.equal(raw.includes('Конфиденциальная'), false);
    const detail = await api(srv, 'GET', `/api/admin/customers/${client.id}`, { cookie: admin.cookie });
    assert.equal(detail.body.notes[0].body, secret);
  } finally {
    await srv.close();
  }
});

test('без ключа заметки не сохраняются в открытом виде', async () => {
  const srv = await startServer({ config: { notesKey: '' } });
  try {
    const admin = await makeAdmin(srv, 'nokey-admin@example.test');
    const client = await registerClient(srv, 'nokey-client@example.test');
    const res = await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: 'текст' } });
    assert.equal(res.status, 503);
    assert.equal(res.body.error, 'notes_unavailable');
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM crm_notes').get().n, 0);
  } finally {
    await srv.close();
  }
});

test('шифрование заметок: подмена данных обнаруживается, ключ нужной длины', () => {
  const key = parseNotesKey(randomBytes(32).toString('base64'));
  const stored = encryptNote(key, 'текст');
  assert.equal(decryptNote(key, stored), 'текст');
  const parts = stored.split(':');
  parts[3] = Buffer.from('подмена').toString('base64');
  assert.throws(() => decryptNote(key, parts.join(':')));
  assert.throws(() => decryptNote(parseNotesKey(randomBytes(32).toString('base64')), stored));
  assert.throws(() => parseNotesKey(randomBytes(16).toString('base64')), /notes_key_invalid/);
});

test('сессионная cookie в режиме production помечена Secure', async () => {
  const srv = await startServer({ config: { cookieSecure: true } });
  try {
    const res = await api(srv, 'POST', '/api/auth/register', { body: { email: 'secure@example.test', password: 'correct-horse-battery' } });
    assert.match(res.headers.get('set-cookie'), /Secure/);
    assert.match(res.headers.get('set-cookie'), /HttpOnly/);
  } finally {
    await srv.close();
  }
});
