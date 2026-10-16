// База данных: SQLite через встроенный node:sqlite. Схема версионируется через PRAGMA user_version.
// Миграции только добавляются в конец списка: уже применённую миграцию не меняем.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('client', 'admin')),
    name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    disabled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    service_id TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('requested', 'confirmed', 'completed', 'cancelled')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX bookings_user ON bookings(user_id);
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL,
    payment_status TEXT NOT NULL CHECK (payment_status IN ('not_paid', 'paid', 'failed', 'refunded')),
    payment_ref TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX orders_user ON orders(user_id);
  CREATE TABLE access_grants (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    source TEXT NOT NULL CHECK (source IN ('free', 'paid')),
    granted_at TEXT NOT NULL,
    revoked_at TEXT,
    UNIQUE (user_id, product_id)
  );
  CREATE TABLE consents (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('granted', 'withdrawn')),
    text_version TEXT NOT NULL,
    language TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );
  CREATE INDEX consents_user ON consents(user_id);
  CREATE TABLE crm_notes (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX crm_notes_user ON crm_notes(user_id);
  -- Журнал действий администратора. Содержимое заметок и контакты сюда не пишутся.
  CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY,
    actor_id INTEGER,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  `
  -- Одноразовые токены восстановления пароля. В базе только хеш; срок и факт использования фиксируются.
  CREATE TABLE password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
  );
  CREATE INDEX password_resets_user ON password_resets(user_id);
  `,
  `
  -- Служебные значения. notes_key_check — контрольная метка ключа заметок: по ней видно, что ключ тот же.
  CREATE TABLE app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  `
  -- Продукты: каталог хранится в базе, администратор управляет публикацией и ценой.
  -- Смена цены не меняет уже созданные заказы: сумма копируется в orders.
  CREATE TABLE products (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('video_lesson', 'consultation')),
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER,
    currency TEXT NOT NULL DEFAULT 'RUB',
    published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  -- Прогресс по урокам. Доступен только при выданном доступе к продукту.
  CREATE TABLE lesson_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, product_id, lesson_id)
  );
  -- Результаты упражнений. Ответы шифруются (AES-256-GCM), в базе только шифротекст.
  CREATE TABLE exercise_results (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    answers TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX exercise_results_user ON exercise_results(user_id);
  `,
  `
  -- Заявки с сайта: только контакты, согласие и предпочтительный слот. Текст обращения сюда не пишется.
  CREATE TABLE contact_requests (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    channel TEXT NOT NULL CHECK (channel IN ('phone', 'email', 'text', 'voice')),
    preferred_slot TEXT NOT NULL DEFAULT '',
    consent_version TEXT NOT NULL,
    consent_language TEXT NOT NULL,
    consent_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
    created_at TEXT NOT NULL
  );
  `,
  // Миграция 6: заказы и согласия сохраняются при удалении клиента (user_id становится NULL, а не каскадно удаляется).
  // Таблицы пересоздаются, поэтому миграция выполняется с выключенными внешними ключами (см. migrate).
  `-- fk-off
    CREATE TABLE orders_new (
      id INTEGER PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      product_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      payment_status TEXT NOT NULL CHECK (payment_status IN ('not_paid', 'paid', 'failed', 'refunded')),
      payment_ref TEXT,
      created_at TEXT NOT NULL
    );
    INSERT INTO orders_new (id, user_id, product_id, amount, currency, payment_status, payment_ref, created_at)
      SELECT id, user_id, product_id, amount, currency, payment_status, payment_ref, created_at FROM orders;
    DROP TABLE orders;
    ALTER TABLE orders_new RENAME TO orders;
    CREATE INDEX orders_user ON orders(user_id);
    CREATE TABLE consents_new (
      id INTEGER PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      consent_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('granted', 'withdrawn')),
      text_version TEXT NOT NULL,
      language TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    );
    INSERT INTO consents_new (id, user_id, consent_type, status, text_version, language, recorded_at)
      SELECT id, user_id, consent_type, status, text_version, language, recorded_at FROM consents;
    DROP TABLE consents;
    ALTER TABLE consents_new RENAME TO consents;
    CREATE INDEX consents_user ON consents(user_id);
  `,
];

export function openDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  migrate(db);
  return db;
}

export function migrate(db) {
  const current = db.prepare('PRAGMA user_version').get().user_version;
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    // Пересборка таблиц: внешние ключи выключаются до транзакции (PRAGMA внутри транзакции не действует).
    const fkOff = MIGRATIONS[version].trimStart().startsWith('-- fk-off');
    if (fkOff) db.exec('PRAGMA foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      if (fkOff && db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('migration_fk_violation');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      if (fkOff) db.exec('PRAGMA foreign_keys = ON');
      throw error;
    }
    if (fkOff) db.exec('PRAGMA foreign_keys = ON');
  }
}

export const SCHEMA_VERSION = MIGRATIONS.length;
