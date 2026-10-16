import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync, chmodSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { openDb } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { checkNotesKey } from '../server/notes-guard.mjs';
import { createBackup, restoreBackup } from '../server/backup.mjs';
import { randomBytes as backupRandom } from 'node:crypto';

const BACKUP_KEY = backupRandom(32);
import { loadNotesKey } from '../server/config.mjs';
import { createMailer } from '../server/mailer.mjs';
import { startServer, api, registerClient, makeAdmin, testConfig } from './helpers/server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const newKey = () => randomBytes(32).toString('base64');

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'kinish-notes-'));
}

test('заметка шифруется при записи и расшифровывается при чтении через API', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'enc-a@example.test');
    const client = await registerClient(srv, 'enc-c@example.test');
    await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: 'Тайна' } });
    const stored = srv.db.prepare('SELECT body FROM crm_notes').get().body;
    assert.match(stored, /^v1:/);
    assert.equal(stored.includes('Тайна'), false);
    const detail = await api(srv, 'GET', `/api/admin/customers/${client.id}`, { cookie: admin.cookie });
    assert.equal(detail.body.notes[0].body, 'Тайна');
  } finally {
    await srv.close();
  }
});

test('клиент и посторонний не получают заметку ни через один маршрут', async () => {
  const srv = await startServer();
  try {
    const admin = await makeAdmin(srv, 'enc-b@example.test');
    const client = await registerClient(srv, 'enc-d@example.test');
    const other = await registerClient(srv, 'enc-e@example.test');
    await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: 'Закрыто' } });
    for (const cookie of [client.cookie, other.cookie]) {
      for (const path of ['/api/me', '/api/me/bookings', '/api/me/consents', '/api/me/access', `/api/admin/customers/${client.id}`]) {
        const res = await api(srv, 'GET', path, { cookie });
        assert.equal(JSON.stringify(res.body).includes('Закрыто'), false, path);
      }
    }
  } finally {
    await srv.close();
  }
});

test('удаление клиента удаляет его заметки из базы и из следующей копии', async () => {
  const srv = await startServer();
  const dir = tempDir();
  try {
    const admin = await makeAdmin(srv, 'del-a@example.test');
    const client = await registerClient(srv, 'del-c@example.test');
    await api(srv, 'POST', `/api/admin/customers/${client.id}/notes`, { cookie: admin.cookie, body: { body: 'Удаляется' } });
    const res = await api(srv, 'DELETE', `/api/admin/customers/${client.id}`, { cookie: admin.cookie, body: { confirm: 'DELETE' } });
    assert.equal(res.status, 200);
    assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM crm_notes WHERE user_id = ?').get(client.id).n, 0);
    const file = createBackup(srv.db, join(dir, 'bk'), new Date(), { key: BACKUP_KEY });
    const plain = join(dir, 'copy.db');
    restoreBackup(file, plain, { key: BACKUP_KEY });
    const { DatabaseSync } = await import('node:sqlite');
    const copy = new DatabaseSync(plain, { readOnly: true });
    assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM crm_notes').get().n, 0);
    copy.close();
  } finally {
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('восстановление копии с тем же ключом читает заметки, с другим — отказывает при запуске', async () => {
  const dir = tempDir();
  try {
    const key = newKey();
    const db = openDb(join(dir, 'live.db'));
    const config = testConfig({ notesKey: key });
    const app = createApp({ db, config });
    assert.equal(typeof app, 'function');
    const info = db.prepare(`INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES ('r@example.test', 'x', 'client', 't', 't')`).run();
    const { encryptNote } = await import('../server/notes-crypto.mjs');
    db.prepare('INSERT INTO crm_notes (user_id, body, created_at) VALUES (?, ?, ?)').run(Number(info.lastInsertRowid), encryptNote(Buffer.from(key, 'base64'), 'Восстановлено'), 't');
    const file = createBackup(db, join(dir, 'bk'), new Date(), { key: BACKUP_KEY });
    db.close();

    const restored = join(dir, 'restored.db');
    restoreBackup(file, restored, { key: BACKUP_KEY });
    const good = openDb(restored);
    checkNotesKey(good, Buffer.from(key, 'base64'));
    good.close();

    const wrong = openDb(restored);
    assert.throws(() => checkNotesKey(wrong, Buffer.from(newKey(), 'base64')), /notes_key_mismatch/);
    wrong.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('без ключа при наличии заметок сервер не стартует', () => {
  const db = openDb(':memory:');
  db.prepare(`INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES ('n@example.test', 'x', 'client', 't', 't')`).run();
  db.prepare('INSERT INTO crm_notes (user_id, body, created_at) VALUES (1, ?, ?)').run('v1:x:y:z', 't');
  assert.throws(() => checkNotesKey(db, null), /notes_key_missing/);
  db.close();
});

test('ключ на месте и метка совпадает: запуск проходит', () => {
  const db = openDb(':memory:');
  const key = Buffer.from(newKey(), 'base64');
  checkNotesKey(db, key);
  checkNotesKey(db, key);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM app_meta WHERE key = 'notes_key_check'`).get().n, 1);
  db.close();
});

test('файл ключа с правами для других пользователей не загружается', () => {
  const dir = tempDir();
  try {
    const file = join(dir, 'k.key');
    writeFileSync(file, `${newKey()}\n`);
    chmodSync(file, 0o644);
    assert.throws(() => loadNotesKey({ NOTES_ENCRYPTION_KEY_FILE: file }), /notes_key_file_permissions/);
    chmodSync(file, 0o600);
    assert.equal(loadNotesKey({ NOTES_ENCRYPTION_KEY_FILE: file }).length, 44);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('генератор создаёт ключ с правами 600, не печатает его и не перезаписывает файл', () => {
  const dir = tempDir();
  try {
    const file = join(dir, 'sub', 'notes.key');
    const first = spawnSync(process.execPath, [join(root, 'scripts', 'generate-notes-key.mjs'), file], { encoding: 'utf8' });
    assert.equal(first.status, 0, first.stderr);
    assert.equal(statSync(file).mode & 0o777, 0o600);
    const content = readFileSync(file, 'utf8').trim();
    assert.equal(Buffer.from(content, 'base64').length, 32);
    assert.equal(first.stdout.includes(content), false);
    const second = spawnSync(process.execPath, [join(root, 'scripts', 'generate-notes-key.mjs'), file], { encoding: 'utf8' });
    assert.equal(second.status, 1);
    assert.equal(readFileSync(file, 'utf8').trim(), content);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('почта: запрос идёт на HTTPS API с Bearer-ключом и полями from/to/subject/text', async () => {
  const calls = [];
  const fake = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200 };
  };
  const mailer = createMailer({ mailApiUrl: 'https://api.example.test/emails', mailApiKey: 'k_test', mailFrom: 'no-reply@example.test' }, fake);
  await mailer.send({ to: 'a@example.test', subject: 'S', text: 'T' });
  assert.equal(calls[0].url, 'https://api.example.test/emails');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer k_test');
  assert.deepEqual(JSON.parse(calls[0].init.body), { from: 'no-reply@example.test', to: 'a@example.test', subject: 'S', text: 'T' });
});

test('почта: http без TLS и отсутствующий ключ не допускаются', async () => {
  assert.throws(() => createMailer({ mailApiUrl: 'http://api.example.test', mailApiKey: 'k' }), /mail_api_url_must_be_https/);
  const off = createMailer({ mailApiUrl: '', mailApiKey: '' });
  assert.equal(off.configured, false);
  await assert.rejects(off.send({ to: 'a@example.test', subject: 'S', text: 'T' }), /mail_not_configured/);
});

test('почта: ответ провайдера с ошибкой приводит к исключению', async () => {
  const mailer = createMailer({ mailApiUrl: 'https://api.example.test/emails', mailApiKey: 'k', mailFrom: 'no-reply@example.test' }, async () => ({ ok: false, status: 422 }));
  await assert.rejects(mailer.send({ to: 'a@example.test', subject: 'S', text: 'T' }), /mail_http_422/);
});
