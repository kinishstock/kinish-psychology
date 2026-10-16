// Создание первого администратора. Пароль не берётся из переменных окружения и не попадает в историю shell.
// Запуск на сервере из папки проекта:  node scripts/create-admin.mjs
//   email и пароль спрашиваются интерактивно; пароль не отображается при вводе.
// Для автоматизации: node scripts/create-admin.mjs --email admin@example.test --password-stdin < файл_с_паролем
// Файл с паролем удалите сразу после создания администратора.
import { createInterface } from 'node:readline';
import { loadConfig } from '../server/config.mjs';
import { openDb } from '../server/db.mjs';
import { createAdmin } from '../server/bootstrap.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

// Ввод с подавленным эхом: символы не выводятся на экран.
function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    let muted = false;
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    rl._writeToOutput = (text) => {
      if (!muted) process.stdout.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    muted = hidden;
  });
}

async function readStdinLine() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8').split(/\r?\n/)[0];
}

async function collect() {
  const email = option('--email') ?? (process.stdin.isTTY ? await ask('Email администратора: ') : '');
  if (flag('--password-stdin')) return { email, password: await readStdinLine() };
  if (!process.stdin.isTTY) throw new Error('interactive_input_required');
  const password = await ask('Пароль (не менее 12 символов): ', { hidden: true });
  const repeat = await ask('Повторите пароль: ', { hidden: true });
  if (password !== repeat) throw new Error('passwords_do_not_match');
  return { email, password };
}

const config = loadConfig();
const db = openDb(config.dbPath);
try {
  const { email, password } = await collect();
  const admin = await createAdmin(db, { email: email.trim(), password });
  console.log(`Администратор создан: id ${admin.id}. Пароль не сохранён и не выводится.`);
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
