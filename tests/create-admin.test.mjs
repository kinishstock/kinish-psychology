import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'create-admin.mjs');

function run(dbPath, args, input) {
  return spawnSync(process.execPath, [script, ...args], {
    input, encoding: 'utf8', env: { PATH: process.env.PATH, DB_PATH: dbPath, NOTES_ENCRYPTION_KEY: '' },
  });
}

test('администратор создаётся из stdin, пароль не попадает в вывод', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-admin-'));
  const dbPath = join(dir, 'admin-test.db');
  try {
    const password = 'stdin-only-password-42';
    const res = run(dbPath, ['--email', 'owner@example.test', '--password-stdin'], `${password}\n`);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.stdout.includes(password) || res.stderr.includes(password), false);
    const db = openDb(dbPath);
    const row = db.prepare('SELECT role, email FROM users WHERE email = ?').get('owner@example.test');
    db.close();
    assert.equal(row.role, 'admin');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('короткий пароль отклоняется, администратор не создаётся', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-admin-'));
  const dbPath = join(dir, 'admin-test.db');
  try {
    const res = run(dbPath, ['--email', 'short@example.test', '--password-stdin'], 'short\n');
    assert.equal(res.status, 1);
    const db = openDb(dbPath);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('без терминала и без --password-stdin пароль не запрашивается и скрипт завершается с ошибкой', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-admin-'));
  try {
    const res = run(join(dir, 'x.db'), ['--email', 'a@example.test'], '');
    assert.equal(res.status, 1);
    assert.match(res.stderr, /interactive_input_required/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
