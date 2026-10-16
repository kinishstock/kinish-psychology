import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, errorText, PRODUCT_TYPES } from '../admin/admin.js';

test('цена в форме: пусто — не продаётся, 0 — бесплатно, целое — платно', () => {
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('   '), null);
  assert.equal(parsePrice('0'), 0);
  assert.equal(parsePrice('4900'), 4900);
});

test('цена в форме: дробные, отрицательные и буквенные значения отклоняются', () => {
  for (const bad of ['-1', '1.5', '4,9', '12a', '1e3', ' -5']) {
    assert.equal(parsePrice(bad), undefined, bad);
  }
});

test('тексты ошибок продуктов совпадают с кодами сервера', () => {
  for (const code of ['id_taken', 'invalid_id', 'invalid_type', 'invalid_title', 'invalid_price', 'product_in_use', 'paid_access_requires_payment']) {
    assert.equal(errorText(code).startsWith('Ошибка:'), false, code);
  }
});

test('типы продуктов в форме совпадают с сервером', () => {
  assert.deepEqual(PRODUCT_TYPES, ['video_lesson', 'consultation']);
});
