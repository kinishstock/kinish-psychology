import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, PROGRAMS } from '../js/data.js';
import { PROGRAM_TEXT } from '../js/i18n/programs.js';
import { CATALOG, RETIRED_PRODUCTS } from '../server/catalog.mjs';

test('семь блоков, и каждый курс блока есть в каталоге сервера', () => {
  assert.equal(PROGRAMS.length, 7);
  const catalogIds = new Set(CATALOG.map((p) => p.id));
  for (const block of PROGRAMS) {
    assert.ok(block.topics.length >= 8, block.id);
    for (const id of block.courses) assert.ok(catalogIds.has(id), `${block.id}: ${id}`);
  }
});

test('цены на сайте совпадают с ценами на сервере (сервер — источник для заказов)', () => {
  for (const course of COURSES) {
    const product = CATALOG.find((p) => p.id === course.id);
    assert.ok(product, course.id);
    assert.equal(course.price, product.price, course.id);
  }
});

test('снятые курсы не попадают ни в блоки, ни в переводы', () => {
  for (const id of RETIRED_PRODUCTS) {
    assert.ok(!PROGRAMS.some((b) => b.courses.includes(id)), id);
    assert.ok(!COURSES.some((c) => c.id === id), id);
  }
});

test('переводы курсов и блоков есть для всех языков, кроме русского (берётся из data.js)', () => {
  for (const lang of ['en', 'uk', 'fr', 'es', 'pt', 'zh']) {
    for (const course of COURSES) assert.ok(PROGRAM_TEXT[lang].courses[course.id], `${lang}: ${course.id}`);
    for (const block of PROGRAMS) {
      assert.ok(PROGRAM_TEXT[lang].blocks[block.id].title, `${lang}: ${block.id}`);
      assert.equal(PROGRAM_TEXT[lang].blocks[block.id].topics.length, block.topics.length, `${lang}: ${block.id} topics`);
    }
  }
});
