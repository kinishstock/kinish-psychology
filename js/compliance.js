// Правила публикации продуктов и согласий. Чистые функции без сети и хранилища.
// По умолчанию всё закрыто: пока юрисдикция не проверена и не включена владельцем, продукт не публикуется.
// Юридические выводы здесь не делаются: поля заполняются только после проверки по официальным источникам.

export const CONSENT_TYPES = ['marketing', 'follow_up', 'immediate_digital_content_delivery'];

export const PRODUCT_TYPES = ['consultation', 'video_lesson'];

// Реестр рынков. review_status: not_reviewed до юридической проверки. enabled и professionalStatusConfirmed
// владелец меняет вручную, только после проверки. Источники — ссылки на официальные ресурсы, без номеров статей.
export const JURISDICTIONS = {
  EU: { name: 'Европейский союз и ЕЭЗ', sources: ['https://commission.europa.eu/law/law-topic/data-protection_en'] },
  UA: { name: 'Украина', sources: ['https://zakon.rada.gov.ua/'] },
  US: { name: 'США', sources: ['https://www.ftc.gov/business-guidance/privacy-security/health-privacy'] },
  GB: { name: 'Великобритания', sources: ['https://ico.org.uk/'] },
  CA: { name: 'Канада', sources: ['https://www.priv.gc.ca/'] },
  AU: { name: 'Австралия', sources: ['https://www.oaic.gov.au/'] },
  CH: { name: 'Швейцария', sources: ['https://www.edoeb.admin.ch/'] },
  BR: { name: 'Бразилия', sources: ['https://www.gov.br/anpd/'] },
};

// Каждый рынок стартует в закрытом состоянии.
export function marketState(code) {
  const market = JURISDICTIONS[code];
  if (!market) return null;
  return { code, ...market, review_status: 'not_reviewed', verified_at: null, enabled: false, professionalStatusConfirmed: false };
}

// Решение о публикации: { allowed, reason }. Причина нужна для админ-отчёта и тестов.
// Возрастные правила (ageRulesConfirmed) владелец подтверждает после проверки требований по рынкам.
export function publicationStatus(productType, marketCode, markets = JURISDICTIONS, { ageRulesConfirmed = false } = {}) {
  if (!PRODUCT_TYPES.includes(productType)) return { allowed: false, reason: 'unknown_product' };
  const market = markets[marketCode];
  if (!market) return { allowed: false, reason: 'unknown_market' };
  if (market.review_status !== 'reviewed' || market.enabled !== true) return { allowed: false, reason: 'market_not_reviewed' };
  if (productType === 'consultation' && market.professionalStatusConfirmed !== true) {
    return { allowed: false, reason: 'professional_status_not_confirmed' };
  }
  if (productType === 'consultation' && ageRulesConfirmed !== true) {
    return { allowed: false, reason: 'age_rules_not_confirmed' };
  }
  return { allowed: true, reason: null };
}

// Согласия по умолчанию: все сняты. Ничего не отмечается заранее.
export function defaultConsents() {
  return Object.fromEntries(CONSENT_TYPES.map((type) => [type, false]));
}

// Возвращает новый объект с изменённым согласием. Неизвестный тип — ошибка, не тихий пропуск.
export function setConsent(consents, type, granted) {
  if (!CONSENT_TYPES.includes(type)) throw new Error(`Unknown consent type: ${type}`);
  return { ...consents, [type]: granted === true };
}

// Запись о согласии для журнала: фиксирует версию текста и момент действия.
export function consentRecord({ customerId, type, granted, textVersion, language, now = new Date() }) {
  if (!CONSENT_TYPES.includes(type)) throw new Error(`Unknown consent type: ${type}`);
  return {
    customer_id: customerId,
    consent_type: type,
    status: granted === true ? 'granted' : 'withdrawn',
    text_version: textVersion,
    language,
    recorded_at: now.toISOString(),
  };
}

// Цена в заказе фиксируется на момент покупки: повторная смена цены продукта её не меняет.
export function snapshotOrder(product, { customerId, now = new Date() }) {
  return {
    customer_id: customerId,
    product_id: product.id,
    amount: product.price,
    currency: product.currency,
    payment_status: 'not_paid_demo',
    created_at: now.toISOString(),
  };
}
