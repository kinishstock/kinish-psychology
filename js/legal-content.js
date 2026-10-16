// Проекты юридических документов на семи языках. Статус: черновик. Не вступает в силу до проверки юристом.
// Сведения оператора подставляются из js/legal-config.js. Не подтверждённое выводится как [FILL IN: поле].
// Текст с пометкой [DECISION: …] требует решения владельца и проверки юристом.
// Версия меняется при любой правке текста: её отправляет форма заявки как textVersion.
import { LEGAL_CONFIG } from './legal-config.js';
import uk from './legal/uk.js';
import ru from './legal/ru.js';
import en from './legal/en.js';
import fr from './legal/fr.js';
import es from './legal/es.js';
import pt from './legal/pt.js';
import zh from './legal/zh.js';

export const LEGAL_VERSION = 'draft-2';
export const LEGAL_LANGS = ['uk', 'ru', 'en', 'fr', 'es', 'pt', 'zh'];
export const LEGAL_DOCS = ['privacy', 'offer', 'consent', 'refund'];

export const LEGAL_DRAFTS = { uk, ru, en, fr, es, pt, zh };

// Подстановка сведений: {operatorName}, {retention.requests} и т. п. Пустое значение — метка для заполнения.
export function fillTokens(text, config = LEGAL_CONFIG) {
  return text.replace(/\{([a-zA-Z.]+)\}/g, (_, path) => {
    const value = path.split('.').reduce((node, key) => (node == null ? null : node[key]), config);
    return value ? String(value) : `[FILL IN: ${path}]`;
  });
}

// Все метки {token} в тексте: нужны тестам и списку сведений для владельца.
export function tokensIn(text) {
  return [...text.matchAll(/\{([a-zA-Z.]+)\}/g)].map((m) => m[1]);
}

// Документ для языка. Все семь языков имеют свой проект, запасного языка нет.
export function draftFor(lang, doc) {
  return LEGAL_DRAFTS[lang][doc];
}
