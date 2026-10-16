import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURRENCY_BY_LANG, convertRub, formatMoney, RUB_PER_UNIT } from '../js/currency.js';

test('каждому языку назначена валюта, для которой есть курс', () => {
  for (const [lang, code] of Object.entries(CURRENCY_BY_LANG)) {
    assert.ok(RUB_PER_UNIT[code], `${lang}: ${code}`);
  }
  assert.equal(CURRENCY_BY_LANG.ru, 'RUB');
  assert.equal(CURRENCY_BY_LANG.en, 'USD');
});

test('конвертация из рублей по демо-курсу', () => {
  assert.equal(convertRub(4900, 'RUB'), 4900);
  assert.ok(Math.abs(convertRub(4900, 'USD') - 4900 / RUB_PER_UNIT.USD) < 1e-9);
});

test('formatMoney даёт разные строки для разных валют и содержит цифры', () => {
  const rub = formatMoney(4900, 'RUB');
  const usd = formatMoney(4900, 'USD');
  const uah = formatMoney(4900, 'UAH');
  assert.notEqual(rub, usd);
  assert.notEqual(usd, uah);
  assert.match(usd, /\d/);
});
