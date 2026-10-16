// Точка входа: запускает HTTP-сервер API. Статику отдаёт Caddy (см. docs/deploy.md).
import { createServer } from 'node:http';
import { loadConfig } from './config.mjs';
import { openDb } from './db.mjs';
import { createApp } from './app.mjs';

const config = loadConfig();
const db = openDb(config.dbPath);
const handle = createApp({ db, config });
const server = createServer((req, res) => handle(req, res));
server.requestTimeout = 15000;
server.headersTimeout = 10000;

server.listen(config.port, config.host, () => {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', message: 'listening', host: config.host, port: config.port }));
});

// Аккуратное завершение: дожидаемся текущих запросов и закрываем базу, чтобы WAL был сброшен.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
