import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, DICTS, t, tl, detectLang } from '../js/i18n/index.js';
import { COURSES, EXERCISES, ARTICLES, SERVICES } from '../js/data.js';

const ru = DICTS.ru;
const OTHERS = Object.fromEntries(Object.entries(DICTS).filter(([code]) => code !== 'ru'));
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('поддерживаются 7 языков: en, es, fr, pt, ru, uk, zh', () => {
  assert.deepEqual(LANGS.map((l) => l.code).sort(), ['en', 'es', 'fr', 'pt', 'ru', 'uk', 'zh']);
});

test('каждый язык из списка имеет словарь', () => {
  for (const lang of LANGS) {
    assert.ok(DICTS[lang.code], `нет словаря: ${lang.code}`);
  }
});

for (const [code, dict] of Object.entries(OTHERS)) {
  test(`${code}: набор ключей совпадает с русским`, () => {
    assert.deepEqual(Object.keys(dict.ui).sort(), Object.keys(ru.ui).sort());
  });

  test(`${code}: пустых строк нет`, () => {
    for (const [key, value] of Object.entries(dict.ui)) {
      assert.ok(value.trim().length > 0, `пусто: ${key}`);
    }
  });

  test(`${code}: плейсхолдеры {n}, {price} и т.п. совпадают с русским`, () => {
    for (const key of Object.keys(ru.ui)) {
      assert.equal(placeholders(dict.ui[key]), placeholders(ru.ui[key]), `плейсхолдеры: ${key}`);
    }
  });

  test(`${code}: контент курсов и упражнений ссылается на существующие id`, () => {
    const courseIds = new Set(COURSES.map((c) => c.id));
    const exerciseIds = new Set(EXERCISES.map((e) => e.id));
    const articleIds = new Set(ARTICLES.map((a) => a.id));
    const serviceIds = new Set(SERVICES.map((s) => s.id));
    for (const id of Object.keys(dict.content.courses ?? {})) assert.ok(courseIds.has(id), `курс ${id}`);
    for (const id of Object.keys(dict.content.exercises ?? {})) assert.ok(exerciseIds.has(id), `упражнение ${id}`);
    for (const id of Object.keys(dict.content.articles ?? {})) assert.ok(articleIds.has(id), `статья ${id}`);
    for (const id of Object.keys(dict.content.services ?? {})) assert.ok(serviceIds.has(id), `услуга ${id}`);
  });

  test(`${code}: списки контента не длиннее данных`, () => {
    assert.ok((dict.content.advantages ?? []).length <= 4);
    assert.ok((dict.content.faq ?? []).length <= 4);
    assert.ok((dict.content.aboutStats ?? []).length <= 3);
  });
}

test('язык определяется по основному языку устройства, неизвестный — английский', () => {
  assert.equal(detectLang(['pt-BR', 'en']), 'pt');
  assert.equal(detectLang(['zh-Hant-TW']), 'zh');
  assert.equal(detectLang(['xx-YY', 'uk']), 'uk');
  assert.equal(detectLang(['hi-IN']), 'en');
  assert.equal(detectLang([]), 'en');
});

test('t подставляет переменные', () => {
  assert.match(t('wiz.step', { n: 2, m: 4 }), /2.*4/);
});

test('неизвестный ключ возвращается как есть, а не пустой строкой', () => {
  assert.equal(t('no.such.key'), 'no.such.key');
});

test('каждый ключ t(...), используемый в js/, есть в русском словаре', () => {
  const root = new URL('../js/', import.meta.url);
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir.pathname ?? dir, name.name);
      if (name.isDirectory()) walk(path);
      else if (path.endsWith('.js')) files.push(path);
    }
  };
  walk(root.pathname);
  const missing = new Set();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const [, key] of source.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
      if (!ru.ui[key]) missing.add(`${file}: ${key}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('tl() переводит строку данных и возвращает исходный текст без перевода', () => {
  assert.equal(tl('Какой-то текст без перевода'), 'Какой-то текст без перевода');
  assert.equal(tl(undefined), undefined);
});
