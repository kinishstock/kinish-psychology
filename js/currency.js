// Валюта привязана к языку: выбрал язык — получил его валюту. Цены в данных хранятся в евро (базовая валюта).
// Курсы официальные (снимок), см. js/rates.js.
import { getLang, currentLocale } from './i18n/index.js';
import { RATES_SNAPSHOT } from './rates.js';

export const UNITS_PER_EUR = Object.fromEntries(Object.entries(RATES_SNAPSHOT).map(([code, r]) => [code, r.per]));

// Валюта каждого языка. Для английского — доллар, для испанского и французского — евро, для португальского — бразильский реал.
export const CURRENCY_BY_LANG = { ru: 'RUB', uk: 'UAH', en: 'USD', zh: 'CNY', es: 'EUR', fr: 'EUR', pt: 'BRL' };

export function getCurrency() {
  return CURRENCY_BY_LANG[getLang()] ?? 'USD';
}

export function convertEur(eur, code = getCurrency()) {
  return eur * UNITS_PER_EUR[code];
}

// Форматирует сумму в евро как деньги валюты текущего языка.
export function formatMoney(eur, code = getCurrency()) {
  const value = convertEur(eur, code);
  return new Intl.NumberFormat(currentLocale(), {
    style: 'currency',
    currency: code,
    numberingSystem: 'latn',
    maximumFractionDigits: 0,
  }).format(value);
}
