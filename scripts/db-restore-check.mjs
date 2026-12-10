// Проверка восстановления: берёт последнюю копию (или указанную), восстанавливает во временный каталог,
// проверяет структуру и расшифровывает все заметки и ответы ключом NOTES_ENCRYPTION_KEY_FILE.
// Рабочую базу не трогает. Запуск: node scripts/db-restore-check.mjs [путь_к_копии]
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { loadConfig } from '../server/config.mjs';
import { parseNotesKey } from '../server/notes-crypto.mjs';
import { latestBackup, restoreBackup, verifyEncryptedFields, loadBackupKey } from '../server/backup.mjs';
import { openDb } from '../server/db.mjs';
import { checkNotesKey } from '../server/notes-guard.mjs';

const config = loadConfig();
const dir = process.env.BACKUP_DIR || join(config.dbPath, '..', 'backups');
// Пустой аргумент (например, пустая переменная в оболочке) не должен молча выбрать последнюю копию.
const source = process.argv.length > 2 ? process.argv[2] : latestBackup(dir)?.path;
const log = (message, extra = {}) => ({ ts: new Date().toISOString(), message, ...extra });

if (!source) {
  console.error(JSON.stringify(log('restore_check_failed', { level: 'error', reason: 'backup_missing' })));
  process.exitCode = 1;
} else {
  const scratch = mkdtempSync(join(tmpdir(), 'kinish-restore-'));
  try {
    const key = loadBackupKey();
    const target = join(scratch, 'restored.db');
    const restored = restoreBackup(source, target, { key });
    const notesKey = config.notesKey ? parseNotesKey(config.notesKey) : null;
    if (notesKey) {
      const db = openDb(target);
      try {
        checkNotesKey(db, notesKey);
      } finally {
        db.close();
      }
    }
    const fields = verifyEncryptedFields(target, notesKey);
    const failed = fields.notes.failed + fields.answers.failed;
    console.log(JSON.stringify(log('restore_check_ok', {
      level: 'info', source, counts: restored.counts,
      encrypted: fields, notesKeyChecked: Boolean(notesKey),
    })));
    if (!notesKey) console.log(JSON.stringify(log('warning', { level: 'warn', reason: 'notes_key_not_set_encrypted_fields_not_checked' })));
    if (failed > 0) {
      console.error(JSON.stringify(log('restore_check_failed', { level: 'error', reason: 'encrypted_fields_unreadable', failed })));
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(JSON.stringify(log('restore_check_failed', { level: 'error', reason: error.message })));
    process.exitCode = 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
