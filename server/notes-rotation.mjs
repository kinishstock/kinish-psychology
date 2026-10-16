// Ротация ключа заметок. Работает на КОПИИ базы: исходный файл не меняется, пока владелец сознательно не заменит его.
// Все строки перешифровываются в одной транзакции. Любая ошибка откатывает транзакцию и удаляет копию.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, rmSync } from 'node:fs';
import { encryptNote, decryptNote } from './notes-crypto.mjs';
import { checkNotesKey } from './notes-guard.mjs';

const CANARY = 'kinish-notes-canary-v1';
const TARGETS = [
  { table: 'crm_notes', column: 'body' },
  { table: 'exercise_results', column: 'answers' },
];

// Перешифровывает все заметки и ответы в копии. Возвращает число строк по таблицам.
export function rotateNotesKey(sourcePath, outPath, oldKey, newKey) {
  if (!Buffer.isBuffer(oldKey) || oldKey.length !== 32 || !Buffer.isBuffer(newKey) || newKey.length !== 32) throw new Error('notes_key_invalid');
  if (oldKey.equals(newKey)) throw new Error('notes_key_same');
  if (existsSync(outPath)) throw new Error('out_exists');

  // Исходная база: проверка старого ключа и снимок. В исходную базу не пишем.
  const source = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    const meta = source.prepare(`SELECT value FROM app_meta WHERE key = 'notes_key_check'`).get();
    if (meta && !canaryMatches(meta.value, oldKey)) throw new Error('notes_key_mismatch');
    source.prepare('VACUUM INTO ?').run(outPath);
  } finally {
    source.close();
  }

  const copy = new DatabaseSync(outPath);
  try {
    const counts = rotateInside(copy, oldKey, newKey);
    checkNotesKey(copy, newKey);
    copy.close();
    return counts;
  } catch (error) {
    copy.close();
    rmSync(outPath, { force: true });
    throw error;
  }
}

function canaryMatches(value, key) {
  try {
    return decryptNote(key, value) === CANARY;
  } catch {
    return false;
  }
}

function rotateInside(copy, oldKey, newKey) {
  const counts = {};
  copy.exec('BEGIN IMMEDIATE');
  try {
    for (const { table, column } of TARGETS) {
      const rows = copy.prepare(`SELECT id, ${column} AS value FROM ${table}`).all();
      const update = copy.prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`);
      for (const row of rows) update.run(encryptNote(newKey, decryptNote(oldKey, row.value)), row.id);
      counts[table] = rows.length;
    }
    const meta = copy.prepare(`SELECT value FROM app_meta WHERE key = 'notes_key_check'`).get();
    if (meta) copy.prepare(`UPDATE app_meta SET value = ? WHERE key = 'notes_key_check'`).run(encryptNote(newKey, CANARY));
    // Проверка до фиксации: каждая строка открывается новым ключом.
    for (const { table, column } of TARGETS) {
      for (const row of copy.prepare(`SELECT ${column} AS value FROM ${table}`).all()) decryptNote(newKey, row.value);
    }
    copy.exec('COMMIT');
  } catch (error) {
    copy.exec('ROLLBACK');
    throw error;
  }
  return counts;
}
