// Восстановление копии в файл базы. Остановите API до запуска.
// Запуск: node scripts/db-restore.mjs <файл_копии> <файл_базы> [--force]
// Без --force существующий файл базы не перезаписывается. Ключ копий: BACKUP_KEY_FILE.
import { restoreBackup, loadBackupKey } from '../server/backup.mjs';

const [source, target] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const force = process.argv.includes('--force');
if (!source || !target) {
  console.error('Использование: node scripts/db-restore.mjs <файл_копии> <файл_базы> [--force]');
  process.exitCode = 2;
} else {
  try {
    const result = restoreBackup(source, target, { force, key: loadBackupKey() });
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', message: 'restore_ok', target, counts: result.counts }));
  } catch (error) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message: 'restore_failed', reason: error.message }));
    process.exitCode = 1;
  }
}
