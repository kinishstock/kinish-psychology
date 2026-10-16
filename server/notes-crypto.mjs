// Шифрование заметок консультаций в базе: AES-256-GCM. Ключ задаётся NOTES_ENCRYPTION_KEY (32 байта, base64).
// Ключ хранится вне базы и копий базы. Без ключа заметки не сохраняются.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function parseNotesKey(base64) {
  const key = Buffer.from(String(base64 || ''), 'base64');
  if (key.length !== 32) throw new Error('notes_key_invalid');
  return key;
}

export function encryptNote(key, plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${data.toString('base64')}`;
}

// Ошибка аутентификации GCM (неверный ключ или подмена данных) бросает исключение, а не возвращает мусор.
export function decryptNote(key, value) {
  const [version, iv, tag, data] = String(value).split(':');
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('note_format_invalid');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
