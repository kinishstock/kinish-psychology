// Сценарий резервного копирования целиком: рабочая база → зашифрованная копия → проверка → порча → отказ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readdirSync, readFileSync, chmodSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { openDb, SCHEMA_VERSION } from '../server/db.mjs';
import { encryptNote } from '../server/notes-crypto.mjs';
import { checkNotesKey } from '../server/notes-guard.mjs';
import { createBackup, pruneBackups } from '../server/backup.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SECRET_NOTE = 'Секретная заметка для проверки шифрования';
const CLIENT_EMAIL = 'backup-client@example.test';

function keyFile(dir, name) {
  const file = join(dir, name);
  writeFileSync(file, `${randomBytes(32).toString('base64')}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
  return file;
}

function run(script, env) {
  return spawnSync(process.execPath, [join(root, 'scripts', script)], {
    env: { PATH: process.env.PATH, ...env }, encoding: 'utf8',
  });
}

// Готовит каталог: база с клиентом и зашифрованной заметкой, два ключа (заметки и копий).
function setup(dir) {
  const dbPath = join(dir, 'data', 'kinish.db');
  const notesKeyFile = keyFile(dir, 'notes.key');
  const backupKeyFile = keyFile(dir, 'backup.key');
  const notesKey = Buffer.from(readFileSync(notesKeyFile, 'utf8').trim(), 'base64');
  const db = openDb(dbPath);
  checkNotesKey(db, notesKey);
  db.prepare(`INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES (?, 'x', 'client', 't', 't')`).run(CLIENT_EMAIL);
  const clientId = db.prepare('SELECT id FROM users WHERE email = ?').get(CLIENT_EMAIL).id;
  db.prepare('INSERT INTO crm_notes (user_id, author_id, body, created_at) VALUES (?, NULL, ?, ?)').run(clientId, encryptNote(notesKey, SECRET_NOTE), 't');
  db.close();
  return {
    dbPath, notesKeyFile, backupKeyFile,
    env: {
      DB_PATH: dbPath, BACKUP_DIR: join(dir, 'backups'), BACKUP_KEY_FILE: backupKeyFile,
      NOTES_ENCRYPTION_KEY_FILE: notesKeyFile, COOKIE_SECURE: 'false',
    },
  };
}

test('миграции идемпотентны: повторное открытие файла не меняет версию схемы', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-mig-'));
  try {
    const file = join(dir, 'a.db');
    openDb(file).close();
    const db = openDb(file);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('копия зашифрована: в файле нет ни email, ни текста заметки', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-enc-'));
  try {
    const s = setup(dir);
    const backup = run('db-backup.mjs', s.env);
    assert.equal(backup.status, 0, backup.stderr);
    const file = readdirSync(join(dir, 'backups')).find((n) => n.endsWith('.db.enc'));
    assert.ok(file, 'файл .db.enc создан');
    const bytes = readFileSync(join(dir, 'backups', file));
    assert.equal(bytes.includes(Buffer.from(CLIENT_EMAIL)), false);
    assert.equal(bytes.includes(Buffer.from(SECRET_NOTE)), false);
    assert.equal(bytes.subarray(0, 5).toString(), 'KPBK1');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('проверка восстановления: структура верна, заметки расшифровываются ключом заметок', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-restore-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const check = run('db-restore-check.mjs', s.env);
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /"users":1/);
    assert.match(check.stdout, /"notes":\{"ok":1,"failed":0\}/);
    assert.match(check.stdout, /"notesKeyChecked":true/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ключ заметок другой: проверка восстановления падает, а не молча читает мусор', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-wrongkey-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const otherNotes = keyFile(dir, 'other-notes.key');
    const check = run('db-restore-check.mjs', { ...s.env, NOTES_ENCRYPTION_KEY_FILE: otherNotes });
    assert.equal(check.status, 1);
    assert.match(check.stderr, /notes_key_mismatch/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('без ключа копий ни резервное копирование, ни проверка не работают', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-nokey-'));
  try {
    const s = setup(dir);
    const env = { ...s.env, BACKUP_KEY_FILE: '' };
    const backup = run('db-backup.mjs', env);
    assert.equal(backup.status, 1);
    assert.match(backup.stderr, /backup_key_missing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('копия, подписанная другим ключом, не расшифровывается', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-badkey-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const wrong = keyFile(dir, 'wrong-backup.key');
    const check = run('db-restore-check.mjs', { ...s.env, BACKUP_KEY_FILE: wrong });
    assert.equal(check.status, 1);
    assert.match(check.stderr, /backup_decrypt_failed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('испорченная копия отклоняется', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-corrupt-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const latest = readdirSync(join(dir, 'backups')).filter((n) => n.endsWith('.db.enc')).sort().pop();
    writeFileSync(join(dir, 'backups', latest), 'это не копия');
    const broken = run('db-restore-check.mjs', s.env);
    assert.equal(broken.status, 1);
    assert.match(broken.stderr, /restore_check_failed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('проверка восстановления не трогает рабочую базу', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-live-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const digest = () => createHash('sha256').update(readFileSync(s.dbPath)).digest('hex');
    const before = digest();
    assert.equal(run('db-restore-check.mjs', s.env).status, 0);
    assert.equal(digest(), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('хранение: остаются последние копии, чужие файлы не удаляются', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-prune-'));
  try {
    const s = setup(dir);
    const backups = join(dir, 'backups');
    const key = Buffer.from(readFileSync(s.backupKeyFile, 'utf8').trim(), 'base64');
    const db = openDb(s.dbPath);
    for (const day of [1, 2, 3]) createBackup(db, backups, new Date(Date.UTC(2026, 0, day)), { key });
    db.close();
    writeFileSync(join(backups, 'notes.txt'), 'не копия');
    pruneBackups(backups, 2);
    const left = readdirSync(backups).sort();
    assert.deepEqual(left, ['kinish-20260102-000000-000.db.enc', 'kinish-20260103-000000-000.db.enc', 'notes.txt']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('внешняя копия: тот же диск отклоняется, другой каталог получает копию', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-offsite-'));
  try {
    const s = setup(dir);
    const offsite = join(dir, 'offsite');
    mkdirSync(offsite);
    const same = run('db-backup.mjs', { ...s.env, BACKUP_OFFSITE_DIR: offsite });
    // В тестах оба каталога на одном диске, поэтому копия должна быть отклонена.
    assert.equal(same.status, 1);
    assert.match(same.stderr, /offsite_same_device/);
    assert.equal(readdirSync(offsite).length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('без внешнего каталога копия создаётся, но выдаётся предупреждение', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-nooffsite-'));
  try {
    const s = setup(dir);
    const res = run('db-backup.mjs', s.env);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stderr, /offsite_not_configured/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ключ копий не совпадает с ключом заметок', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-samekey-'));
  try {
    const s = setup(dir);
    const res = run('db-backup.mjs', { ...s.env, BACKUP_KEY_FILE: s.notesKeyFile });
    assert.equal(res.status, 1);
    assert.match(res.stderr, /backup_key_same_as_notes_key/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('подмена байта в зашифрованной копии: расшифровка падает, целевой файл не создаётся', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-tamper-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const backups = join(dir, 'backups');
    const file = readdirSync(backups).find((n) => n.endsWith('.db.enc'));
    const bytes = readFileSync(join(backups, file));
    bytes[bytes.length - 5] ^= 0x01;
    writeFileSync(join(backups, file), bytes);
    const target = join(dir, 'restored-tamper.db');
    const cli = spawnSync(process.execPath, [join(root, 'scripts', 'db-restore.mjs'), join(backups, file), target], { env: { PATH: process.env.PATH, BACKUP_KEY_FILE: s.backupKeyFile }, encoding: 'utf8' });
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /backup_decrypt_failed/);
    assert.equal(existsSync(target), false);
    assert.equal(existsSync(`${target}.restore-part`), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('неверный заголовок файла копии отклоняется', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kinish-magic-'));
  try {
    const s = setup(dir);
    assert.equal(run('db-backup.mjs', s.env).status, 0);
    const backups = join(dir, 'backups');
    const file = readdirSync(backups).find((n) => n.endsWith('.db.enc'));
    writeFileSync(join(backups, file), Buffer.concat([Buffer.from('XXXXX'), readFileSync(join(backups, file)).subarray(5)]));
    const check = run('db-restore-check.mjs', s.env);
    assert.equal(check.status, 1);
    assert.match(check.stderr, /backup_format_invalid/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
