// Полное восстановление в отдельное окружение: живая база с данными → зашифрованная копия → восстановление
// в новый каталог → проверка → запуск API на восстановленной базе → заметка читается через API.
// Все данные тестовые; каталоги временные и удаляются после теста.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readdirSync, chmodSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { openDb } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { createAdmin } from '../server/bootstrap.mjs';
import { encryptNote } from '../server/notes-crypto.mjs';
import { checkNotesKey } from '../server/notes-guard.mjs';
import { api, testConfig, PASSWORD } from './helpers/server.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NOTE = 'Заметка для полного восстановления';
const ANSWER_ID = 'exercise-restore-1';

function keyFile(dir, name) {
  const file = join(dir, name);
  writeFileSync(file, `${randomBytes(32).toString('base64')}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
  return file;
}
const readKey = (file) => Buffer.from(readFileSync(file, 'utf8').trim(), 'base64');
const script = (name, env) => spawnSync(process.execPath, [join(root, 'scripts', name)], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });

async function startApp(dbPath, notesKeyB64) {
  const db = openDb(dbPath);
  const app = createApp({ db, config: testConfig({ notesKey: notesKeyB64 }), mailer: { send: async () => {} } });
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { db, srv: { base: `http://127.0.0.1:${server.address().port}`, db }, close: () => new Promise((r) => { server.close(r); server.closeAllConnections(); db.close(); }) };
}

test('полное восстановление: копия → новый каталог → API читает заметку и клиент входит', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-full-'));
  let restored;
  try {
    const notesKeyFile = keyFile(dir, 'notes.key');
    const backupKeyFile = keyFile(dir, 'backup.key');
    const notesKey = readKey(notesKeyFile).toString('base64');
    const liveDb = join(dir, 'live', 'kinish.db');

    // Живая база: админ, клиент (через API), заметка и ответ на упражнение.
    const live = await startApp(liveDb, notesKey);
    await createAdmin(live.db, { email: 'full-admin@example.test', password: PASSWORD });
    const login = await api(live.srv, 'POST', '/api/auth/login', { body: { email: 'full-admin@example.test', password: PASSWORD } });
    const reg = await api(live.srv, 'POST', '/api/auth/register', { body: { email: 'full-client@example.test', password: PASSWORD, name: 'Клиент' } });
    const clientId = reg.body.user.id;
    await api(live.srv, 'POST', `/api/admin/customers/${clientId}/notes`, { cookie: login.cookie, body: { body: NOTE } });
    live.db.prepare('INSERT INTO exercise_results (user_id, exercise_id, answers, created_at) VALUES (?, ?, ?, ?)')
      .run(clientId, ANSWER_ID, encryptNote(readKey(notesKeyFile), 'ответ'), 't');
    await live.close();

    // Копия и проверка.
    const env = { DB_PATH: liveDb, BACKUP_DIR: join(dir, 'backups'), BACKUP_KEY_FILE: backupKeyFile, NOTES_ENCRYPTION_KEY_FILE: notesKeyFile, COOKIE_SECURE: 'false' };
    const backup = script('db-backup.mjs', env);
    assert.equal(backup.status, 0, backup.stderr);

    // Отдельное окружение: новый каталог, своя база.
    const restoreDir = join(dir, 'restore-env');
    const restoredDb = join(restoreDir, 'kinish.db');
    const backupFile = readdirSync(join(dir, 'backups')).find((n) => n.endsWith('.db.enc'));
    const restoreCli = spawnSync(process.execPath, [join(root, 'scripts', 'db-restore.mjs'), join(dir, 'backups', backupFile), restoredDb], { env: { PATH: process.env.PATH, BACKUP_KEY_FILE: backupKeyFile }, encoding: 'utf8' });
    assert.equal(restoreCli.status, 0, restoreCli.stderr);
    assert.match(restoreCli.stdout, /restore_ok/);
    assert.equal(existsSync(restoredDb), true);

    // Повторное восстановление без --force не перезаписывает.
    const again = spawnSync(process.execPath, [join(root, 'scripts', 'db-restore.mjs'), join(dir, 'backups', backupFile), restoredDb], { env: { PATH: process.env.PATH, BACKUP_KEY_FILE: backupKeyFile }, encoding: 'utf8' });
    assert.equal(again.status, 1);
    assert.match(again.stderr, /target_exists/);

    const check = script('db-restore-check.mjs', { ...env, DB_PATH: restoredDb });
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /"notes":\{"ok":1,"failed":0\}/);

    // API на восстановленной базе: заметка читается, клиент входит с тем же паролем.
    restored = await startApp(restoredDb, notesKey);
    const adminLogin = await api(restored.srv, 'POST', '/api/auth/login', { body: { email: 'full-admin@example.test', password: PASSWORD } });
    assert.equal(adminLogin.status, 200);
    const customer = await api(restored.srv, 'GET', `/api/admin/customers/${clientId}`, { cookie: adminLogin.cookie });
    assert.equal(customer.status, 200);
    assert.equal(customer.body.notes[0].body, NOTE);
    const clientLogin = await api(restored.srv, 'POST', '/api/auth/login', { body: { email: 'full-client@example.test', password: PASSWORD } });
    assert.equal(clientLogin.status, 200);
    assert.equal(restored.db.prepare('SELECT COUNT(*) AS n FROM exercise_results').get().n, 1);

    // Другой ключ заметок: восстановленная база не запускается.
    await restored.close();
    restored = null;
    assert.throws(() => { const db = openDb(restoredDb); try { checkNotesKey(db, readKey(keyFile(dir, 'other.key'))); } finally { db.close(); } }, /notes_key_mismatch/);
  } finally {
    if (restored) await restored.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
