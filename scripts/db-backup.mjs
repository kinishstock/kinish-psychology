// Запуск по расписанию: node scripts/db-backup.mjs. Создаёт зашифрованную копию (BACKUP_KEY_FILE), проверяет её и хранит BACKUP_KEEP последних.
import { dirname, join } from 'node:path';
import { loadConfig } from '../server/config.mjs';
import { openDb } from '../server/db.mjs';
import { createBackup, verifyBackup, pruneBackups, loadBackupKey, copyOffsite } from '../server/backup.mjs';

const config = loadConfig();
const dir = process.env.BACKUP_DIR || join(config.dbPath, '..', 'backups');
const keep = Number(process.env.BACKUP_KEEP || 14);
const db = openDb(config.dbPath);
try {
  const key = loadBackupKey();
  const file = createBackup(db, dir, new Date(), { key });
  const result = verifyBackup(file, { key });
  const removed = pruneBackups(dir, keep);
  // Внешняя копия обязательна для продакшена. Без неё копия лежит на том же сервере: это предупреждение в журнале.
  const offsite = process.env.BACKUP_OFFSITE_DIR ? copyOffsite(file, process.env.BACKUP_OFFSITE_DIR, dirname(config.dbPath)) : null;
  if (!offsite) console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', message: 'offsite_not_configured' }));
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', message: 'backup_ok', file, offsite, counts: result.counts, pruned: removed.length }));
} catch (error) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message: 'backup_failed', reason: error.message }));
  process.exitCode = 1;
} finally {
  db.close();
}
