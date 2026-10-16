// Ротация ключа заметок на копии базы. Исходная база и старый ключ не меняются.
// Запуск: node scripts/rotate-notes-key.mjs --db <база> --old <старый_ключ> --new <новый_ключ> --out <новая_база>
// После успеха см. docs/key-management.md (раздел «Ротация ключа заметок»): остановка API, замена файла, смена ключа в api.env.
import { readFileSync } from 'node:fs';
import { rotateNotesKey } from '../server/notes-rotation.mjs';
import { parseNotesKey } from '../server/notes-crypto.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const [db, oldFile, newFile, out] = ['--db', '--old', '--new', '--out'].map(arg);
if (!db || !oldFile || !newFile || !out) {
  console.error('Использование: node scripts/rotate-notes-key.mjs --db <база> --old <старый_ключ> --new <новый_ключ> --out <новая_база>');
  process.exitCode = 2;
} else {
  try {
    const oldKey = parseNotesKey(readFileSync(oldFile, 'utf8').trim());
    const newKey = parseNotesKey(readFileSync(newFile, 'utf8').trim());
    const counts = rotateNotesKey(db, out, oldKey, newKey);
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', message: 'rotation_ok', out, rows: counts }));
  } catch (error) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message: 'rotation_failed', reason: error.message }));
    process.exitCode = 1;
  }
}
