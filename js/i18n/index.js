// Языки сайта. Язык выбирает пользователь или определяет браузер по основному языку устройства.
// Неизвестный ключ возвращает русский текст, поэтому частичный перевод не ломает страницу.
import { readState, writeState } from '../store.js';
import ru from './ru.js';
import uk from './uk.js';
import en from './en.js';
import fr from './fr.js';
import es from './es.js';
import zh from './zh.js';
import pt from './pt.js';
import ruApp from './ru-app.js';
import ukApp from './uk-app.js';
import enApp from './en-app.js';
import frApp from './fr-app.js';
import esApp from './es-app.js';
import zhApp from './zh-app.js';
import ptApp from './pt-app.js';

// Языки сайта: английский, испанский, французский, португальский, русский, украинский и китайский.
export const LANGS = [
  { code: 'uk', label: 'Українська', locale: 'uk-UA' },
  { code: 'ru', label: 'Русский', locale: 'ru-RU' },
  { code: 'en', label: 'English', locale: 'en-US' },
  { code: 'fr', label: 'Français', locale: 'fr-FR' },
  { code: 'es', label: 'Español', locale: 'es-ES' },
  { code: 'pt', label: 'Português', locale: 'pt-BR' },
  { code: 'zh', label: '中文', locale: 'zh-CN' },
];

const RTL = LANGS.filter((l) => l.rtl).map((l) => l.code);

// Словарь языка = базовые ключи (<код>.js) + ключи кабинетов и labels (<код>-app.js).
const compose = (base, app) => ({
  ui: { ...base.ui, ...app.ui },
  content: base.content,
  labels: app.labels,
});
export const DICTS = {
  ru: compose(ru, ruApp),
  uk: compose(uk, ukApp),
  en: compose(en, enApp),
  fr: compose(fr, frApp),
  es: compose(es, esApp),
  zh: compose(zh, zhApp),
  pt: compose(pt, ptApp),
};
const STORE_KEY = 'lang';
const FALLBACK = 'en';

// Первый поддерживаемый язык из списка предпочтений (например navigator.languages): 'pt-BR' → 'pt'.
export function detectLang(preferred = []) {
  for (const tag of preferred) {
    const primary = String(tag).toLowerCase().split('-')[0];
    if (DICTS[primary]) return primary;
  }
  return FALLBACK;
}

function browserLanguages() {
  try {
    return globalThis.navigator?.languages ?? [];
  } catch {
    return [];
  }
}

// Сохранённый выбор важнее определения по устройству.
export function getLang() {
  const saved = readState(STORE_KEY, null);
  if (DICTS[saved]) return saved;
  return detectLang(browserLanguages());
}

// Язык документа и направление текста (арабский и урду — справа налево).
export function applyDocumentLang() {
  const code = getLang();
  const root = globalThis.document?.documentElement;
  if (!root) return;
  root.lang = code;
  root.dir = RTL.includes(code) ? 'rtl' : 'ltr';
}

export function setLang(code) {
  if (!DICTS[code]) return;
  writeState(STORE_KEY, code);
  applyDocumentLang();
}

export function currentLocale() {
  return LANGS.find((l) => l.code === getLang()).locale;
}

// t('home.title', { accent: '…' }) — подставляет {name}; значения вставляются как есть, экранируйте сами.
export function t(key, vars = {}) {
  const template = DICTS[getLang()].ui[key] ?? DICTS.ru.ui[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? vars[name] : match));
}

// Перевод строки данных по её русскому тексту. Нет перевода — возвращается исходный текст.
export function tl(text) {
  if (text === undefined || text === null) return text;
  return DICTS[getLang()].labels[text] ?? text;
}

// Тексты данных (курсы, услуги, FAQ…). Для русского возвращает undefined: тогда берётся значение из data.js.
export function content(kind, id) {
  return DICTS[getLang()].content[kind]?.[id];
}

// Списки по порядку (преимущества, FAQ, подписи статистики) или объект speaker. Пусто — значит брать из data.js.
export function contentList(kind) {
  return DICTS[getLang()].content[kind] ?? [];
}
