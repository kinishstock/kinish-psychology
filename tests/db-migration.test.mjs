// Миграция 6 на базе версии 5 с данными: данные и связи сохраняются, внешние ключи в порядке.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, openDb, SCHEMA_VERSION } from '../server/db.mjs';

test('миграция 6: заказы и согласия сохраняются, связи доступов не теряются', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-mig-'));
  try {
    const path = join(dir, 'v5.db');
    const old = new DatabaseSync(path);
    old.exec('PRAGMA foreign_keys = ON');
    for (const sql of MIGRATIONS.slice(0, 5)) old.exec(sql);
    old.exec('PRAGMA user_version = 5');
    old.prepare(`INSERT INTO users (id, email, password_hash, role, created_at, updated_at) VALUES (7, 'mig@example.test', 'x', 'client', 't', 't')`).run();
    old.prepare(`INSERT INTO orders (id, user_id, product_id, amount, currency, payment_status, created_at) VALUES (3, 7, 'inner-value', 4900, 'RUB', 'not_paid', 't')`).run();
    old.prepare(`INSERT INTO consents (id, user_id, consent_type, status, text_version, language, recorded_at) VALUES (5, 7, 'marketing', 'granted', 'v1', 'uk', 't')`).run();
    old.prepare(`INSERT INTO access_grants (user_id, product_id, source, granted_at, order_id) VALUES (7, 'free-guide', 'free', 't', 3)`).run();
    old.close();

    const db = openDb(path);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.equal(db.prepare('SELECT user_id FROM orders WHERE id = 3').get().user_id, 7);
    assert.equal(db.prepare('SELECT user_id FROM consents WHERE id = 5').get().user_id, 7);
    assert.equal(db.prepare('SELECT order_id FROM access_grants WHERE user_id = 7').get().order_id, 3);

    // Удаление клиента: заказ и согласие остаются, доступ уходит каскадом.
    db.prepare('DELETE FROM users WHERE id = 7').run();
    assert.equal(db.prepare('SELECT user_id FROM orders WHERE id = 3').get().user_id, null);
    assert.equal(db.prepare('SELECT user_id FROM consents WHERE id = 5').get().user_id, null);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM access_grants').get().n, 0);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    db.close();

    // Повторное открытие не меняет версию и не падает.
    openDb(path).close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
