// Локальный сервер для проверки в браузере: статика сайта и админки + API на одном порту (same-origin).
// Только для разработки. В production статику отдаёт Caddy, API работает отдельно (см. docs/deploy.md).
// Почта не отправляется: письма попадают в память и доступны на /__dev/outbox (только этот сервер).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, extname, normalize, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const PORT = Number(process.env.PORT || 5173);
const outbox = [];

// Ключ для разработки хранится в data/dev-notes.key (права 600). Потеря файла делает dev-данные нечитаемыми.
function devNotesKey() {
  if (process.env.NOTES_ENCRYPTION_KEY) return process.env.NOTES_ENCRYPTION_KEY;
  const file = join(root, 'data', 'dev-notes.key');
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  }
  return readFileSync(file, 'utf8').trim();
}
const config = {
  port: PORT, host: '127.0.0.1', dbPath: process.env.DB_PATH || join(root, 'data', 'dev.db'),
  publicOrigin: `http://localhost:${PORT}`, cookieSecure: false, trustProxy: false, market: null,
  sessionDays: 14, bodyLimitBytes: 16 * 1024, resetMinutes: 60, mailApiUrl: '', mailApiKey: '', mailFrom: 'dev@localhost',
  notesKey: devNotesKey(), registerMax: 1000, contactMax: 1000,
};
const db = openDb(config.dbPath);
const api = createApp({ db, config, mailer: { configured: true, send: async (message) => { outbox.push({ ...message, at: new Date().toISOString() }); } } });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const SERVED = ['index.html', 'admin', 'css', 'js', 'fonts', 'data', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'robots.txt', 'sitemap.xml'];

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = normalize(join(root, rel));
  const first = rel.split('/').filter(Boolean)[0];
  if (!file.startsWith(root + sep) || !SERVED.includes(first)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
    return;
  }
  try {
    const info = await stat(file);
    if (info.isDirectory()) return serveStatic(req, res, `${rel.replace(/\/?$/, '/')}index.html`);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
  }
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return api(req, res);
  if (url.pathname === '/__dev/outbox') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(outbox));
    return;
  }
  return serveStatic(req, res, url.pathname);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`dev server: http://localhost:${PORT}`);
});
