import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.mjs';
import { purgeExpired, loadRetentionPolicy } from '../server/retention.mjs';

const NOW = new Date('2030-01-01T00:00:00Z');
const OLD = '2020-01-01T00:00:00.000Z';
const RECENT = '2029-12-31T00:00:00.000Z';

function seeded() {
  const db = openDb(':memory:');
  const userId = Number(db.prepare(`INSERT INTO users (email, password_hash, role, created_at, updated_at) VALUES ('r@example.test', 'x', 'client', 't', 't')`).run().lastInsertRowid);
  const req = (status, at) => db.prepare(`INSERT INTO contact_requests (name, phone, email, channel, consent_version, consent_language, consent_at, status, created_at) VALUES ('Имя', '+70000000000', 'a@example.test', 'email', 'v1', 'ru', ?, ?, ?)`).run(at, status, at);
  req('closed', OLD); req('closed', RECENT); req('new', OLD);
  db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at) VALUES (?, 'x', ?, 'completed', 't', 't')`).run(userId, OLD);
  db.prepare(`INSERT INTO bookings (user_id, service_id, scheduled_at, status, created_at, updated_at) VALUES (?, 'x', ?, 'confirmed', 't', 't')`).run(userId, OLD);
  db.prepare(`INSERT INTO crm_notes (user_id, body, created_at) VALUES (?, 'v1:a:b:c', ?)`).run(userId, OLD);
  db.prepare(`INSERT INTO audit_log (actor_id, action, target, created_at) VALUES (1, 'x', 'user:2', ?)`).run(OLD);
  return db;
}

const policy = (approved, overrides = {}) => ({
  approved,
  categories: Object.fromEntries(['requests', 'adminLog', 'bookings', 'notes', 'orders', 'consents'].map((name) => [name, { days: name === 'orders' || name === 'consents' ? null : 365, action: 'delete', ...overrides[name] }])),
});
const off = { requests: { days: null }, adminLog: { days: null }, bookings: { days: null }, notes: { days: null }, orders: { days: null }, consents: { days: null } };

test('approved=false: ничего не удаляется, даже если сроки заданы', () => {
  const db = seeded();
  const result = purgeExpired(db, NOW, policy(false));
  assert.deepEqual(Object.values(result), [null, null, null, null, null, null]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM contact_requests').get().n, 3);
  db.close();
});

test('по умолчанию все категории выключены', () => {
  const db = seeded();
  assert.equal(purgeExpired(db, NOW, policy(true, off)).requests, null);
  db.close();
});

test('сухой прогон считает, не удаляя', () => {
  const db = seeded();
  const result = purgeExpired(db, NOW, policy(true), { dryRun: true });
  assert.equal(result.requests, 1);
  assert.equal(result.bookings, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM contact_requests').get().n, 3);
  db.close();
});

test('обезличивание заявок очищает контакты, строка остаётся', () => {
  const db = seeded();
  const p = policy(true, { requests: { action: 'anonymize' }, adminLog: { days: null }, bookings: { days: null }, notes: { days: null } });
  assert.equal(purgeExpired(db, NOW, p).requests, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM contact_requests').get().n, 3);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM contact_requests WHERE name <> '' OR email <> ''`).get().n, 2);
  db.close();
});

test('журнал администратора обезличивается: без адреса цели и актора', () => {
  const db = seeded();
  const p = policy(true, { adminLog: { action: 'anonymize' }, requests: { days: null }, bookings: { days: null }, notes: { days: null } });
  assert.equal(purgeExpired(db, NOW, p).adminLog, 1);
  const row = db.prepare('SELECT actor_id, target FROM audit_log').get();
  assert.equal(row.actor_id, null);
  assert.equal(row.target, '[anonymized]');
  db.close();
});

test('заказы и согласия: удаление и обезличивание запрещены в политике', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kp-ret-'));
  try {
    const file = join(dir, 'r.json');
    writeFileSync(file, JSON.stringify(policy(true, { orders: { days: 365 } })));
    assert.throws(() => loadRetentionPolicy(file), /retention_action_not_allowed:orders/);
    writeFileSync(file, JSON.stringify({ approved: true, categories: { ...off, orders: { days: null, action: 'delete' }, consents: { days: null, action: 'delete' } } }));
    assert.equal(loadRetentionPolicy(file).approved, true);
    assert.throws(() => purgeExpired(openDb(':memory:'), NOW, { approved: true, categories: { ...loadRetentionPolicy(file).categories, consents: { days: 30, action: 'delete' } } }), /retention_action_not_allowed|not_implemented/);
    writeFileSync(file, JSON.stringify({ approved: true, categories: { notes: { days: 0, action: 'delete' } } }));
    assert.throws(() => loadRetentionPolicy(file), /retention_days_invalid:notes/);
    writeFileSync(file, JSON.stringify({ approved: true, categories: { notes: { days: 30, action: 'anonymize' } } }));
    assert.throws(() => loadRetentionPolicy(file), /retention_action_not_allowed:notes/);
    writeFileSync(file, JSON.stringify({ categories: {} }));
    assert.throws(() => loadRetentionPolicy(file), /retention_approved_missing/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('репозиторный config/retention.json: не утверждён и все сроки пустые', () => {
  const p = loadRetentionPolicy(new URL('../config/retention.json', import.meta.url).pathname);
  assert.equal(p.approved, false);
  assert.ok(Object.values(p.categories).every((r) => r.days === null));
});
