// Выбор новостей под язык сайта. Заголовок только на языке сайта: ru и uk берут свои, остальные языки — английский.
export function newsLangFor(siteLang) {
  return siteLang === 'ru' || siteLang === 'uk' ? siteLang : 'en';
}

// items идут от свежих к старым (их сортирует scripts/news-core.mjs). Возвращает не больше count новостей.
export function pickForLang(items, siteLang, count = 5) {
  const lang = newsLangFor(siteLang);
  return items
    .filter((item) => item.titles?.[lang])
    .slice(0, count)
    .map((item) => ({ title: item.titles[lang], link: item.link, source: item.source, published: item.published }));
}
