import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURRENCY_BY_LANG, convertEur, formatMoney, UNITS_PER_EUR } from '../js/currency.js';

test('каждому языку назначена валюта, для которой есть курс от евро', () => {
  for (const [lang, code] of Object.entries(CURRENCY_BY_LANG)) {
    assert.ok(UNITS_PER_EUR[code], `${lang}: ${code}`);
  }
  assert.equal(CURRENCY_BY_LANG.ru, 'RUB');
  assert.equal(CURRENCY_BY_LANG.en, 'USD');
});

test('базовая валюта — евро: 1 EUR = 1 EUR, остальные считаются от него', () => {
  assert.equal(convertEur(49, 'EUR'), 49);
  assert.ok(Math.abs(convertEur(49, 'USD') - 49 * UNITS_PER_EUR.USD) < 1e-9);
});

test('formatMoney даёт разные строки для разных валют и содержит цифры', () => {
  const eur = formatMoney(49, 'EUR');
  const usd = formatMoney(49, 'USD');
  const uah = formatMoney(49, 'UAH');
  assert.notEqual(eur, usd);
  assert.notEqual(usd, uah);
  assert.match(usd, /\d/);
});
