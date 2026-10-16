import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeText, isPsychology, parseFeed, pickTop } from '../scripts/news-core.mjs';
import { newsLangFor, pickForLang } from '../js/news-pick.js';

const FEED = `<?xml version="1.0"?><rss><channel>
<item><title><![CDATA[Тревожность и стресс у подростков &amp; семья]]></title><link>https://example.test/a</link><pubDate>Fri, 16 Oct 2026 10:00:00 GMT</pubDate></item>
<item><title>Футбольный матч</title><link>https://example.test/sport</link><pubDate>Fri, 16 Oct 2026 10:00:00 GMT</pubDate></item>
<item><title>Без ссылки про психолога</title><pubDate>Fri, 16 Oct 2026 10:00:00 GMT</pubDate></item>
<item><title>Старая психология</title><link>https://example.test/old</link><pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate></item>
<item><title>Insecure psychology</title><link>http://insecure.test/x</link><pubDate>Fri, 16 Oct 2026 09:00:00 GMT</pubDate></item>
</channel></rss>`;

test('декодирует CDATA и HTML-сущности', () => {
  assert.equal(decodeText('<![CDATA[A &amp; B]]>'), 'A & B');
  assert.equal(decodeText('it&#8217;s'), 'it’s');
});

test('узнаёт психологические темы на трёх языках и отсеивает прочие', () => {
  assert.equal(isPsychology('Anxiety rises in teens', '', 'en'), true);
  assert.equal(isPsychology('Depression risk after childbirth', '', 'en'), true);
  assert.equal(isPsychology('Governmental budget vote', '', 'en'), false);
  assert.equal(isPsychology('Тревожность у подростков', '', 'ru'), true);
  assert.equal(isPsychology('Футбольный матч', '', 'ru'), false);
  assert.equal(isPsychology('Повітряна тривога вночі', '', 'uk'), false);
  assert.equal(isPsychology('Депресія серед підлітків', '', 'uk'), true);
  assert.equal(isPsychology('Знижки на зиму', 'Поведение покупателей меняется', 'ru'), true);
});

test('разбирает элементы: только психологические, с https-ссылкой и заголовком', () => {
  const items = parseFeed(FEED, { name: 'Test', lang: 'ru' });
  assert.deepEqual(items.map((i) => i.titles), [
    { ru: 'Тревожность и стресс у подростков & семья' },
    { ru: 'Старая психология' },
  ]);
  assert.equal(items[0].source, 'Test');
});

test('выбирает новости за последние сутки, без дублей, свежие первыми', () => {
  const now = Date.parse('2026-10-16T12:00:00Z');
  const items = [
    { titles: { en: 'a' }, link: 'https://x.test/1', source: 'S', published: Date.parse('2026-10-16T11:00:00Z') },
    { titles: { en: 'a2' }, link: 'https://x.test/1', source: 'S', published: Date.parse('2026-10-16T10:00:00Z') },
    { titles: { en: 'old' }, link: 'https://x.test/2', source: 'S', published: Date.parse('2026-10-14T11:00:00Z') },
    { titles: { en: 'b' }, link: 'https://x.test/3', source: 'S', published: Date.parse('2026-10-16T09:00:00Z') },
  ];
  const top = pickTop(items, { now });
  assert.deepEqual(top.map((i) => i.titles.en), ['a', 'b']);
  assert.equal(top[0].published, '2026-10-16T11:00:00.000Z');
});

test('pickTop ограничивает количество', () => {
  const now = Date.parse('2026-10-16T12:00:00Z');
  const items = Array.from({ length: 30 }, (_, i) => ({ titles: { en: `t${i}` }, link: `https://x.test/${i}`, source: 'S', published: now - i * 60000 }));
  assert.equal(pickTop(items, { now }).length, 20);
  assert.equal(pickTop(items, { now, count: 5 }).length, 5);
});

test('язык заголовка: ru и uk остаются собой, остальные языки получают английский', () => {
  assert.equal(newsLangFor('ru'), 'ru');
  assert.equal(newsLangFor('uk'), 'uk');
  assert.equal(newsLangFor('fr'), 'en');
  assert.equal(newsLangFor('zh'), 'en');
});

test('pickForLang показывает только заголовки на языке сайта, не больше пяти', () => {
  const items = [
    { titles: { en: 'English one' }, link: 'https://x.test/en', source: 'SD', published: '2026-10-16T11:00:00.000Z' },
    { titles: { ru: 'Русская новость' }, link: 'https://x.test/ru', source: 'BBC', published: '2026-10-16T10:00:00.000Z' },
    { titles: { uk: 'Українська новина' }, link: 'https://x.test/uk', source: 'BBC', published: '2026-10-16T09:00:00.000Z' },
    ...Array.from({ length: 6 }, (_, i) => ({ titles: { ru: `ru${i}` }, link: `https://x.test/ru${i}`, source: 'BBC', published: '2026-10-16T08:00:00.000Z' })),
  ];
  const ru = pickForLang(items, 'ru');
  assert.equal(ru.length, 5);
  assert.equal(ru[0].title, 'Русская новость');
  assert.equal(ru[0].link, 'https://x.test/ru');
  assert.deepEqual(pickForLang(items, 'uk').map((i) => i.title), ['Українська новина']);
  assert.deepEqual(pickForLang(items, 'fr').map((i) => i.title), ['English one']);
});
