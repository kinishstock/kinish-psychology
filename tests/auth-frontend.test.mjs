// Проверки клиентского кода авторизации: демо-вход удалён, пароль не сохраняется в браузере.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const jsFiles = () => readdirSync(join(root, 'js'), { recursive: true })
  .filter((f) => f.endsWith('.js') && !f.startsWith('i18n/'))
  .map((f) => join('js', f));

test('демо-вход и демо-регистрация удалены из кода', () => {
  for (const file of jsFiles()) {
    const source = read(file);
    assert.equal(/startClientDemo|startStaffDemo|demo-login|renderDemoLogin|bindDemoLogin/.test(source), false, file);
  }
});

test('сотрудническая демо-зона с выбором роли удалена из маршрутов', () => {
  const app = read('js/app.js');
  assert.equal(/add\('\/(team|crm|psych)/.test(app), false);
  assert.equal(existsSync(join(root, 'js/pages/team.js')), false);
});

test('пароль и токен сессии не пишутся в localStorage или sessionStorage', () => {
  for (const file of [...jsFiles(), 'admin/admin.js']) {
    const source = read(file);
    assert.equal(/localStorage\.setItem|sessionStorage\.setItem/.test(source) && /password|token/i.test(source) && file !== 'js/store.js', false, file);
  }
});

test('страницы входа и регистрации отправляют пароль только в POST-запросе', () => {
  const auth = read('js/auth-client.js');
  assert.equal(/\?password=|&password=|location\.(hash|href)\s*=.*password/.test(auth), false);
  assert.match(auth, /request\('POST', '\/api\/auth\/login'/);
});

test('сессия не хранится в браузере: клиент держит только профиль из /api/auth/me', () => {
  const auth = read('js/auth-client.js');
  assert.equal(/localStorage|sessionStorage|document\.cookie/.test(auth), false);
});

import { existsSync } from 'node:fs';
