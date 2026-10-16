// Обновление ленты «Новости дня» по психологии: берёт публичные RSS-ленты, отбирает психологические новости
// за последние сутки и пишет data/news.json. Сайт сам выбирает топ-5 на языке страницы (js/news-pick.js).
// Запуск: node scripts/update-news.mjs   (вручную или по расписанию, см. README, раздел «Новости»).
// Сайт показывает заголовок, дату, название источника и ссылку. Текст статей не копируется.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseFeed, pickTop } from './news-core.mjs';

// Источники. Только публичные RSS-ленты; проверяйте условия каждого источника.
// lang — язык заголовков в ленте. Перевода нет: ru и uk видят только свои заголовки.
export const FEEDS = [
  { name: 'ScienceDaily', lang: 'en', url: 'https://www.sciencedaily.com/rss/mind_brain/psychology.xml' },
  { name: 'ScienceDaily', lang: 'en', url: 'https://www.sciencedaily.com/rss/health_medicine/mental_health.xml' },
  { name: 'BBC News Русская служба', lang: 'ru', url: 'https://feeds.bbci.co.uk/russian/rss.xml' },
  { name: 'BBC News Українська', lang: 'uk', url: 'https://feeds.bbci.co.uk/ukrainian/rss.xml' },
];

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'data', 'news.json');

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(feed.url, { headers: { 'User-Agent': 'kinish-news-demo/0.1' }, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseFeed(await response.text(), feed);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const errors = [];
  const all = [];
  for (const feed of FEEDS) {
    try {
      all.push(...(await fetchFeed(feed)));
    } catch (error) {
      errors.push(`${feed.name}: ${error.message}`);
    }
  }
  const items = pickTop(all, { windowHours: 24, count: 20 });
  if (!items.length) {
    // Пустой результат не перезаписывает прежние новости.
    console.error('Психологических новостей не получено, файл не изменён.', errors.join('; '));
    process.exitCode = 1;
    return;
  }
  const payload = { generatedAt: new Date().toISOString(), windowHours: 24, items, errors };
  writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n');
  console.log(`Записано ${items.length} новостей в data/news.json`, errors.length ? `(ошибки: ${errors.join('; ')})` : '');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}

