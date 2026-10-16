// Проверка базы ключом заметок: метка и расшифровка всех заметок и ответов. Базу не меняет.
// Запуск: node scripts/verify-notes-key.mjs <база> <файл_ключа>
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseNotesKey } from '../server/notes-crypto.mjs';
import { verifyEncryptedFields } from '../server/backup.mjs';

const [file, keyFile] = process.argv.slice(2);
if (!file || !keyFile) {
  console.error('Использование: node scripts/verify-notes-key.mjs <база> <файл_ключа>');
  process.exitCode = 2;
} else {
  try {
    const key = parseNotesKey(readFileSync(keyFile, 'utf8').trim());
    const db = new DatabaseSync(file, { readOnly: true });
    const meta = db.prepare(`SELECT value FROM app_meta WHERE key = 'notes_key_check'`).get();
    db.close();
    const fields = verifyEncryptedFields(file, key);
    const failed = fields.notes.failed + fields.answers.failed;
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: failed ? 'error' : 'info', message: failed ? 'notes_key_check_failed' : 'notes_key_check_ok', canary: Boolean(meta), encrypted: fields }));
    if (failed) process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message: 'notes_key_check_failed', reason: error.message }));
    process.exitCode = 1;
  }
}
