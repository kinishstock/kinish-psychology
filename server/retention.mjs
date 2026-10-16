// Сроки хранения по категориям. Политика берётся из config/retention.json (см. docs/compliance/retention-proposal.md).
// По умолчанию ничего не делается: approved=false или days=null отключают категорию.
// Заказы и согласия: требования к их хранению определяет юрист. Пока для них удаление и обезличивание запрещены,
// потому что схема (user_id NOT NULL, каскадное удаление) не даёт сохранить запись без владельца.
import { readFileSync } from 'node:fs';

const ACTIONS_ALLOWED = {
  requests: ['delete', 'anonymize'],
  adminLog: ['delete', 'anonymize'],
  bookings: ['delete'],
  notes: ['delete'],
  orders: [],
  consents: [],
};

const SQL = {
  requests: {
    count: `SELECT COUNT(*) AS n FROM contact_requests WHERE status = 'closed' AND created_at < ?`,
    delete: `DELETE FROM contact_requests WHERE status = 'closed' AND created_at < ?`,
    anonymize: `UPDATE contact_requests SET name = '', phone = '', email = '', preferred_slot = '' WHERE status = 'closed' AND created_at < ? AND (name <> '' OR phone <> '' OR email <> '' OR preferred_slot <> '')`,
  },
  adminLog: {
    count: 'SELECT COUNT(*) AS n FROM audit_log WHERE created_at < ?',
    delete: 'DELETE FROM audit_log WHERE created_at < ?',
    anonymize: `UPDATE audit_log SET actor_id = NULL, target = '[anonymized]' WHERE created_at < ? AND target <> '[anonymized]'`,
  },
  bookings: {
    count: `SELECT COUNT(*) AS n FROM bookings WHERE status IN ('completed', 'cancelled') AND scheduled_at < ?`,
    delete: `DELETE FROM bookings WHERE status IN ('completed', 'cancelled') AND scheduled_at < ?`,
  },
  notes: {
    count: 'SELECT COUNT(*) AS n FROM crm_notes WHERE created_at < ?',
    delete: 'DELETE FROM crm_notes WHERE created_at < ?',
  },
};

// Загрузка и проверка политики. Ошибка в файле останавливает запуск скрипта, а не даёт тихо удалить лишнее.
export function loadRetentionPolicy(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof raw.approved !== 'boolean') throw new Error('retention_approved_missing');
  for (const [name, rule] of Object.entries(raw.categories || {})) {
    if (!(name in ACTIONS_ALLOWED)) throw new Error(`retention_unknown_category:${name}`);
    if (rule.days !== null && (!Number.isInteger(rule.days) || rule.days < 1 || rule.days > 36500)) throw new Error(`retention_days_invalid:${name}`);
    if (rule.days !== null && !ACTIONS_ALLOWED[name].includes(rule.action)) throw new Error(`retention_action_not_allowed:${name}`);
  }
  return {
    approved: raw.approved,
    categories: Object.fromEntries(Object.keys(ACTIONS_ALLOWED).map((name) => [name, raw.categories?.[name] ?? { days: null, action: 'delete' }])),
  };
}

// Возвращает число затронутых строк по категориям (null — категория выключена).
// dryRun: только подсчёт. Всё выполняется одной транзакцией.
export function purgeExpired(db, now, policy, { dryRun = false } = {}) {
  const result = {};
  const cutoffFor = (days) => new Date(now.getTime() - days * 86400000).toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const [name, rule] of Object.entries(policy.categories)) {
      if (!policy.approved || rule.days === null) {
        result[name] = null;
        continue;
      }
      if (!SQL[name]) throw new Error(`retention_category_not_implemented:${name}`);
      const cutoff = cutoffFor(rule.days);
      const sql = dryRun ? SQL[name].count : SQL[name][rule.action];
      const stmt = db.prepare(sql);
      result[name] = dryRun ? stmt.get(cutoff).n : stmt.run(cutoff).changes;
    }
    db.exec(dryRun ? 'ROLLBACK' : 'COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return result;
}
