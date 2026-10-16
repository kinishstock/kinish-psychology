// Валюта привязана к языку: выбрал язык — получил его валюту. Цены в данных хранятся в рублях.
// Курсы демонстрационные, не биржевые.
import { getLang, currentLocale } from './i18n/index.js';

// Сколько рублей стоит одна единица валюты (демо-курсы).
export const RUB_PER_UNIT = { RUB: 1, USD: 90, EUR: 98, UAH: 2.2, CNY: 12.5, BRL: 16 };

// Валюта каждого языка. Для английского — доллар, для испанского и французского — евро, для португальского — бразильский реал.
export const CURRENCY_BY_LANG = { ru: 'RUB', uk: 'UAH', en: 'USD', zh: 'CNY', es: 'EUR', fr: 'EUR', pt: 'BRL' };

export function getCurrency() {
  return CURRENCY_BY_LANG[getLang()] ?? 'USD';
}

export function convertRub(rub, code = getCurrency()) {
  return rub / RUB_PER_UNIT[code];
}

// Форматирует сумму в рублях как деньги валюты текущего языка.
export function formatMoney(rub, code = getCurrency()) {
  const value = convertRub(rub, code);
  return new Intl.NumberFormat(currentLocale(), {
    style: 'currency',
    currency: code,
    numberingSystem: 'latn',
    maximumFractionDigits: value < 100 ? 2 : 0,
  }).format(value);
}
