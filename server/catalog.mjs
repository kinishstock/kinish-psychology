// Каталог продуктов на сервере. Источник цен для заказов: сервер, а не браузер.
// price: целое число в базовой валюте. null — цена не назначена, продажа закрыта.
// Базовая валюта EUR. Пересчёт в валюту языка делает клиент (js/currency.js), не сервер.
// Суммы — владелец задал в тексте запроса; подтвердить, что это евро.
export const BASE_CURRENCY = 'EUR';

// Старые курсы, снятые с продажи. Записи в базе остаются (история заказов), но не публикуются.
export const RETIRED_PRODUCTS = ['calm-body', 'patterns'];

export const CATALOG = [
  { id: 'inner-value', type: 'video_lesson', title: 'Внутренняя ценность', price: 49 },
  { id: 'boundaries', type: 'video_lesson', title: 'Личные границы без чувства вины', price: 49 },
  { id: 'guilt-release', type: 'video_lesson', title: 'Освобождение от чувства вины', price: 49 },
  { id: 'emotional-stability', type: 'video_lesson', title: 'Эмоциональная устойчивость', price: 49 },
  { id: 'relationships', type: 'video_lesson', title: 'Отношения без потери себя', price: 49 },
  { id: 'conflicts', type: 'video_lesson', title: 'Искусство разрешения конфликтов', price: 49 },
  { id: 'purpose', type: 'video_lesson', title: 'Поиск своего предназначения', price: 49 },
  { id: 'meaning', type: 'video_lesson', title: 'Поиск смысла жизни', price: 49 },
  { id: 'procrastination', type: 'video_lesson', title: 'Преодоление прокрастинации', price: 49 },
  { id: 'financial-basic', type: 'video_lesson', title: 'Финансовая ясность: старт', price: 49 },
  { id: 'financial-plus', type: 'video_lesson', title: 'Финансовая ясность: углублённо', price: 99 },
  { id: 'financial-full', type: 'video_lesson', title: 'Финансовая ясность: полный разбор', price: 199 },
  { id: 'free-guide', type: 'video_lesson', title: 'Бесплатный материал: дневник состояний', price: 0 },
  { id: 'individual-consultation', type: 'consultation', title: 'Индивидуальная консультация, 50 минут', price: 100 },
  { id: 'pair-consultation', type: 'consultation', title: 'Консультация в паре, 60 минут', price: 150 },
];

export function findProduct(id) {
  return CATALOG.find((product) => product.id === id) || null;
}

// Публичная часть каталога: без внутренних полей.
export function publicCatalog() {
  return CATALOG.map(({ id, type, title, price }) => ({ id, type, title, price, currency: BASE_CURRENCY }));
}
