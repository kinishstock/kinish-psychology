// Проверка ключа заметок при старте. Потеря или подмена ключа должна останавливать сервер, а не молча ломать чтение.
import { encryptNote, decryptNote } from './notes-crypto.mjs';

const CANARY = 'kinish-notes-canary-v1';

export function checkNotesKey(db, key) {
  const meta = db.prepare(`SELECT value FROM app_meta WHERE key = 'notes_key_check'`).get();
  const hasNotes = Boolean(db.prepare('SELECT 1 FROM crm_notes LIMIT 1').get());
  if (!key) {
    if (hasNotes) throw new Error('notes_key_missing');
    return;
  }
  if (!meta) {
    // Метка создаётся один раз. Заметки без метки означают, что ключ нельзя проверить.
    if (hasNotes) throw new Error('notes_key_unverifiable');
    db.prepare(`INSERT INTO app_meta (key, value) VALUES ('notes_key_check', ?)`).run(encryptNote(key, CANARY));
    return;
  }
  let matches = false;
  try {
    matches = decryptNote(key, meta.value) === CANARY;
  } catch {
    matches = false;
  }
  if (!matches) throw new Error('notes_key_mismatch');
}
