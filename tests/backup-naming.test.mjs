import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { openDb } from '../server/db.mjs';
import { createBackup } from '../server/backup.mjs';

const ROOT = join(import.meta.dirname, '..');

test('две копии в одну секунду получают разные имена', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-naming-'));
  const db = openDb(join(dir, 'kinish.db'));
  try {
    const key = randomBytes(32);
    const base = Date.UTC(2026, 0, 2, 3, 4, 5);
    const a = createBackup(db, join(dir, 'bk'), new Date(base + 100), { key });
    const b = createBackup(db, join(dir, 'bk'), new Date(base + 200), { key });
    assert.notEqual(a, b);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('пустой аргумент db-restore-check не выбирает последнюю копию', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-naming-'));
  try {
    const result = spawnSync(process.execPath, [join(ROOT, 'scripts/db-restore-check.mjs'), ''], {
      env: { ...process.env, DB_PATH: join(dir, 'kinish.db'), BACKUP_DIR: dir, BACKUP_KEY_FILE: join(dir, 'none.key') },
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout, /restore_check_ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
