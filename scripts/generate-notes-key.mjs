// Создаёт ключ шифрования заметок в файле вне репозитория. Ключ нигде не выводится: ни в консоль, ни в журнал.
// Запуск: node scripts/generate-notes-key.mjs [путь]. По умолчанию ~/.config/kinish/notes-encryption.key
// Файл создаётся с правами 600, каталог 700. Существующий файл не перезаписывается.
import { randomBytes, createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const file = resolve(process.argv[2] || join(homedir(), '.config', 'kinish', 'notes-encryption.key'));
const key = randomBytes(32).toString('base64');
try {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  chmodSync(dirname(file), 0o700);
  writeFileSync(file, `${key}\n`, { flag: 'wx', mode: 0o600 });
  chmodSync(file, 0o600);
} catch (error) {
  if (error.code === 'EEXIST') {
    console.error(`Файл уже существует, ключ не перезаписан: ${file}`);
  } else {
    console.error(`Ошибка записи: ${error.code || error.message}`);
  }
  process.exitCode = 1;
  // Ключ в памяти не нужен дальше. Обнуляем ссылку, не печатаем.
}
if (!process.exitCode) {
  const fingerprint = createHash('sha256').update(key).digest('hex').slice(0, 16);
  console.log(`Ключ создан: ${file}`);
  console.log(`Отпечаток (не секрет, для сверки с резервной копией): sha256:${fingerprint}`);
  console.log('Сохраните копию файла отдельно от базы данных и от серверных копий. Потеря ключа = потеря доступа к данным, которые он шифрует.');
}
