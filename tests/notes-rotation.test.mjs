import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { openDb } from '../server/db.mjs';
import { checkNotesKey } from '../server/notes-guard.mjs';
import { encryptNote, decryptNote } from '../server/notes-crypto.mjs';
import { rotateNotesKey } from '../server/notes-rotation.mjs';

const NOTE = 'Ротация: текст заметки';

function setup(dir) {
  const path = join(dir, 'live.db');
  const oldKey = randomBytes(32);
  const newKey = randomBytes(32);
  const db = openDb(path);
  checkNotesKey(db, oldKey);
  const userId = Number(db.prepare(`INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES ('rot@example.test', 'x', 'client', 't', 't')`).run().lastInsertRowid);
  db.prepare('INSERT INTO crm_notes (user_id, body, created_at) VALUES (?, ?, ?)').run(userId, encryptNote(oldKey, NOTE), 't');
  db.prepare('INSERT INTO exercise_results (user_id, exercise_id, answers, created_at) VALUES (?, ?, ?, ?)').run(userId, 'ex-1', encryptNote(oldKey, '{"a":1}'), 't');
  db.close();
  return { path, oldKey, newKey, out: join(dir, 'rotated.db') };
}

const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

test('ротация: копия читается новым ключом, старый ключ отклоняется, исходная база не меняется', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-rot-'));
  try {
    const s = setup(dir);
    const before = digest(s.path);
    const counts = rotateNotesKey(s.path, s.out, s.oldKey, s.newKey);
    assert.deepEqual(counts, { crm_notes: 1, exercise_results: 1 });
    assert.equal(digest(s.path), before, 'исходная база не изменилась');

    const rotated = openDb(s.out);
    checkNotesKey(rotated, s.newKey);
    const body = rotated.prepare('SELECT body FROM crm_notes').get().body;
    assert.equal(decryptNote(s.newKey, body), NOTE);
    assert.throws(() => decryptNote(s.oldKey, body));
    assert.throws(() => checkNotesKey(rotated, s.oldKey), /notes_key_mismatch/);
    rotated.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('неверный старый ключ: ничего не создаётся', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-rot-'));
  try {
    const s = setup(dir);
    assert.throws(() => rotateNotesKey(s.path, s.out, s.newKey, s.oldKey), /notes_key_mismatch/);
    assert.equal(existsSync(s.out), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ошибка в середине (повреждённая заметка): копия удаляется, исходная база цела', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-rot-'));
  try {
    const s = setup(dir);
    const db = openDb(s.path);
    db.prepare('INSERT INTO crm_notes (user_id, body, created_at) VALUES (1, ?, ?)').run('v1:broken:broken:broken', 't');
    db.close();
    const before = digest(s.path);
    assert.throws(() => rotateNotesKey(s.path, s.out, s.oldKey, s.newKey));
    assert.equal(existsSync(s.out), false);
    assert.equal(digest(s.path), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('одинаковые ключи и существующий выходной файл отклоняются', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-rot-'));
  try {
    const s = setup(dir);
    assert.throws(() => rotateNotesKey(s.path, s.out, s.oldKey, s.oldKey), /notes_key_same/);
    rotateNotesKey(s.path, s.out, s.oldKey, s.newKey);
    assert.throws(() => rotateNotesKey(s.path, s.out, s.oldKey, s.newKey), /out_exists/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
