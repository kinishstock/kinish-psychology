// Сборка production-копии сайта без серверного кода, тестов и данных. Запуск: node scripts/build-site.mjs [каталог]
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, 'dist', 'site');
const ENTRIES = ['index.html', 'admin', 'css', 'js', 'fonts', 'data/news.json', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'robots.txt', 'sitemap.xml'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const entry of ENTRIES) {
  cpSync(join(root, entry), join(out, entry), { recursive: true });
}
console.log(`Сайт собран: ${out}`);
