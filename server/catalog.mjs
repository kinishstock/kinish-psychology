// Каталог продуктов на сервере. Источник цен для заказов: сервер, а не браузер.
// price: целое число в базовой валюте. null — цена не назначена, продажа закрыта.
// Базовая валюта RUB: как в js/data.js. Пересчёт в другие валюты делает клиент (js/currency.js), не сервер.
export const BASE_CURRENCY = 'RUB';

export const CATALOG = [
  { id: 'calm-body', type: 'video_lesson', title: 'Спокойное тело: работа со стрессом', price: 4900 },
  { id: 'patterns', type: 'video_lesson', title: 'Повторяющиеся модели поведения', price: 5900 },
  { id: 'free-guide', type: 'video_lesson', title: 'Бесплатный материал: дневник состояний', price: 0 },
  { id: 'individual-consultation', type: 'consultation', title: 'Индивидуальная консультация', price: null },
];

export function findProduct(id) {
  return CATALOG.find((product) => product.id === id) || null;
}

// Публичная часть каталога: без внутренних полей.
export function publicCatalog() {
  return CATALOG.map(({ id, type, title, price }) => ({ id, type, title, price, currency: BASE_CURRENCY }));
}
