// Настройки сервера из переменных окружения. Секретов в коде нет: сессии случайные, ключей нет.
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Ключ заметок: предпочтительно из файла (NOTES_ENCRYPTION_KEY_FILE), файл не должен быть доступен другим пользователям.
// Ключ из переменной окружения допустим, но он попадает в окружение процесса.
export function loadNotesKey(env) {
  const file = env.NOTES_ENCRYPTION_KEY_FILE;
  if (file) {
    if (statSync(file).mode & 0o077) throw new Error('notes_key_file_permissions');
    return readFileSync(file, 'utf8').trim();
  }
  return env.NOTES_ENCRYPTION_KEY || '';
}

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 8787),
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || join(root, 'data', 'kinish.db'),
    // Единственный разрешённый источник для запросов, меняющих данные (защита от CSRF через Origin).
    publicOrigin: env.PUBLIC_ORIGIN || 'http://localhost:5173',
    // В production cookie только по HTTPS. Локально отключается явно: COOKIE_SECURE=false.
    cookieSecure: env.COOKIE_SECURE !== 'false',
    // За Caddy IP клиента берём из X-Forwarded-For. Включать только за доверенным прокси.
    trustProxy: env.TRUST_PROXY === 'true',
    // Рынок, по которому решается публикация консультаций. Не задан — продажа консультаций закрыта.
    market: env.SERVICE_MARKET || null,
    // Возрастные правила для консультаций: true только после проверки требований юристом.
    ageRulesConfirmed: env.AGE_RULES_CONFIRMED === 'true',
    sessionDays: Number(env.SESSION_DAYS || 14),
    mailApiUrl: env.MAIL_API_URL || '',
    mailApiKey: env.MAIL_API_KEY || '',
    mailFrom: env.MAIL_FROM || '',
    resetMinutes: Number(env.RESET_MINUTES || 60),
    // Ключ шифрования заметок консультаций. Не задан — заметки не сохраняются.
    notesKey: loadNotesKey(env),
    // Регистраций с одного адреса за 15 минут.
    registerMax: Number(env.REGISTER_MAX || 10),
    // Заявок с одного адреса за 15 минут.
    contactMax: Number(env.CONTACT_MAX || 20),
    bodyLimitBytes: 16 * 1024,
  };
}
