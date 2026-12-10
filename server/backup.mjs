// Резервные копии: снимок через VACUUM INTO, шифрование файла ключом BACKUP_KEY_FILE и проверка восстановления.
// Копия содержит персональные данные даже при зашифрованных полях, поэтому файл шифруется целиком (AES-256-GCM).
// Ключ копий отдельный от ключа заметок: потеря одного не должна раскрывать другое. Ключ хранится вне репозитория.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { SCHEMA_VERSION } from './db.mjs';
import { decryptNote } from './notes-crypto.mjs';

const TABLES = ['users', 'sessions', 'bookings', 'orders', 'access_grants', 'consents', 'crm_notes', 'audit_log', 'exercise_results', 'lesson_progress', 'contact_requests'];
const MAGIC = Buffer.from('KPBK1');
const BACKUP_PATTERN = /^kinish-.*\.db(\.enc)?$/;

function stamp(date) {
  // Миллисекунды в имени: две копии в одну секунду не должны конфликтовать (backup_exists).
  return date.toISOString().replace(/[-:]/g, '').replace('T', '-').replace('.', '-').replace('Z', '');
}

// Ключ копий: 32 байта в base64, файл с правами 600 (как ключ заметок).
export function loadBackupKey(env = process.env) {
  const file = env.BACKUP_KEY_FILE;
  if (!file) throw new Error('backup_key_missing');
  if (statSync(file).mode & 0o077) throw new Error('backup_key_file_permissions');
  const raw = readFileSync(file, 'utf8').trim();
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('backup_key_invalid');
  // Ключ копий и ключ заметок должны быть разными: компрометация одного не открывает другое.
  if (env.NOTES_ENCRYPTION_KEY_FILE && existsSync(env.NOTES_ENCRYPTION_KEY_FILE) && readFileSync(env.NOTES_ENCRYPTION_KEY_FILE, 'utf8').trim() === raw) {
    throw new Error('backup_key_same_as_notes_key');
  }
  return key;
}

function encryptBuffer(key, plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), data]);
}

function decryptBuffer(key, blob) {
  if (blob.length < MAGIC.length + 28 || !blob.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('backup_format_invalid');
  const iv = blob.subarray(MAGIC.length, MAGIC.length + 12);
  const tag = blob.subarray(MAGIC.length + 12, MAGIC.length + 28);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(blob.subarray(MAGIC.length + 28)), decipher.final()]);
  } catch {
    throw new Error('backup_decrypt_failed');
  }
}

// Снимок живой базы, шифрование и запись атомарно (сначала временный файл, затем переименование).
export function createBackup(db, dir, now = new Date(), { key } = {}) {
  if (!key) throw new Error('backup_key_missing');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, `kinish-${stamp(now)}.db.enc`);
  if (existsSync(file)) throw new Error('backup_exists');
  // Незашифрованный снимок живёт только в каталоге 0700 и удаляется сразу после шифрования.
  const workDir = mkdtempSync(join(dir, '.tmp-'));
  const plainTmp = join(workDir, 'snapshot.db');
  try {
    db.prepare('VACUUM INTO ?').run(plainTmp);
    const blob = encryptBuffer(key, readFileSync(plainTmp));
    const encTmp = `${file}.part`;
    writeFileSync(encTmp, blob, { mode: 0o600 });
    renameSync(encTmp, file);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
  return file;
}

// Расшифровка во временный каталог 0700 (не в каталог копий). Вызывающий удаляет его после работы.
function materialize(file, key) {
  if (!file.endsWith('.enc')) return { path: file, dir: null };
  if (!key) throw new Error('backup_key_missing');
  const plain = decryptBuffer(key, readFileSync(file));
  const dir = mkdtempSync(join(dirname(file), '.verify-'));
  const path = join(dir, 'plain.db');
  writeFileSync(path, plain, { mode: 0o600 });
  return { path, dir };
}

// Проверка: целостность, версия схемы, число строк по таблицам.
export function verifyBackup(file, { key } = {}) {
  if (!existsSync(file)) throw new Error('backup_missing');
  const { path, dir } = materialize(file, key);
  try {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
      if (integrity !== 'ok') throw new Error('integrity_failed');
      const version = db.prepare('PRAGMA user_version').get().user_version;
      if (version !== SCHEMA_VERSION) throw new Error(`schema_version_mismatch:${version}`);
      const counts = {};
      for (const table of TABLES) {
        counts[table] = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
      }
      return { ok: true, schemaVersion: version, counts };
    } finally {
      db.close();
    }
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}

// Проверка зашифрованных полей восстановленной базы тем ключом, который задан сейчас.
// Возвращает число записей, которые расшифровались, и число тех, что не расшифровались.
export function verifyEncryptedFields(dbPath, notesKey) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const result = { notes: { ok: 0, failed: 0 }, answers: { ok: 0, failed: 0 } };
    if (!notesKey) return result;
    const check = (rows, bucket, column) => {
      for (const row of rows) {
        try {
          decryptNote(notesKey, row[column]);
          result[bucket].ok += 1;
        } catch {
          result[bucket].failed += 1;
        }
      }
    };
    check(db.prepare('SELECT body FROM crm_notes').all(), 'notes', 'body');
    check(db.prepare('SELECT answers FROM exercise_results').all(), 'answers', 'answers');
    return result;
  } finally {
    db.close();
  }
}

// Восстановление: сначала проверка копии, затем запись в target. Существующий файл не затирается без force.
export function restoreBackup(file, target, { force = false, key } = {}) {
  verifyBackup(file, { key });
  if (existsSync(target) && !force) throw new Error('target_exists');
  for (const suffix of ['-wal', '-shm']) rmSync(target + suffix, { force: true });
  // Запись во временный файл рядом с целью, затем переименование: сбой не оставляет наполовину записанную базу.
  mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
  const part = `${target}.restore-part`;
  const plain = file.endsWith('.enc') ? decryptBuffer(key, readFileSync(file)) : readFileSync(file);
  writeFileSync(part, plain, { mode: 0o600 });
  try {
    const result = verifyBackup(part);
    renameSync(part, target);
    return result;
  } catch (error) {
    rmSync(part, { force: true });
    throw error;
  }
}

// Оставляет последние keep копий. Удаляются только файлы kinish-*.db и kinish-*.db.enc.
export function pruneBackups(dir, keep) {
  const files = listBackups(dir);
  const removed = files.slice(0, Math.max(0, files.length - keep));
  for (const name of removed) rmSync(join(dir, name));
  return removed;
}

function listBackups(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => BACKUP_PATTERN.test(name)).sort();
}

export function latestBackup(dir) {
  const files = listBackups(dir);
  if (!files.length) return null;
  const name = files[files.length - 1];
  return { name, path: join(dir, name), bytes: statSync(join(dir, name)).size };
}

// Внешняя копия: файл копируется в каталог на другом устройстве (диске или сетевом хранилище).
// На том же устройстве, что и рабочая база, копия не считается внешней и отклоняется.
export function copyOffsite(file, offsiteDir, dataDir) {
  if (!existsSync(offsiteDir)) throw new Error('offsite_dir_missing');
  if (statSync(offsiteDir).dev === statSync(dataDir).dev) throw new Error('offsite_same_device');
  const target = join(offsiteDir, basename(file));
  copyFileSync(file, target);
  const same = readFileSync(file).equals(readFileSync(target));
  if (!same) {
    rmSync(target, { force: true });
    throw new Error('offsite_copy_mismatch');
  }
  return target;
}
