// Удаление и обезличивание по срокам хранения. Без --apply только считает строки (сухой прогон).
// Политика: config/retention.json (или файл из RETENTION_CONFIG). approved=false — ничего не делает.
// Выводит только числа, содержимое записей не печатается.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../server/config.mjs';
import { openDb } from '../server/db.mjs';
import { purgeExpired, loadRetentionPolicy } from '../server/retention.mjs';

const apply = process.argv.includes('--apply');
const config = loadConfig();
const file = process.env.RETENTION_CONFIG || join(dirname(fileURLToPath(import.meta.url)), '..', 'config', 'retention.json');
const db = openDb(config.dbPath);
try {
  const policy = loadRetentionPolicy(file);
  const result = purgeExpired(db, new Date(), policy, { dryRun: !apply });
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', mode: apply ? 'applied' : 'dry_run', approved: policy.approved, rows: result }));
} catch (error) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message: 'retention_failed', reason: error.message }));
  process.exitCode = 1;
} finally {
  db.close();
}
