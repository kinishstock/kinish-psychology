// Логика ИИ-ассистента (демо): контакты, кризис, разбор записи на мысли и задачи, язык речи.
// Ничего не отправляет и не анализирует «по-настоящему»: разбор — простые правила по словам.

// Кризисные фразы на языках сайта. При совпадении данные не собираются, показываем экстренную помощь.
const CRISIS_RE = /suicid|kill myself|end my life|self-?harm|hurt myself|suicíd|me matar|matarme|hacerme da|me machucar|me faire du mal|me tuer|самоубий|суицид|покончить с собой|убить себя|самоповреж|самогуб|покінчити з собою|вбити себе|самопошкод|自杀|轻生|伤害自己/i;

// Слова, по которым фраза считается задачей или планом.
const TASK_RE = /нужно|надо|хочу|попробую|планирую|буду|сделать|задач|поговорить|треба|спробую|планую|маю|need to|should|want to|will|plan to|try to|necesito|quiero|voy a|preciso|vou|devo|quero|需要|计划|想要/i;

const MAX_POINTS = 10;

const LOCALES = { ru: 'ru-RU', uk: 'uk-UA', en: 'en-US', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', zh: 'zh-CN' };

export function detectCrisis(text) {
  return CRISIS_RE.test(String(text ?? ''));
}

export function voiceLocale(lang) {
  return LOCALES[lang] ?? 'en-US';
}

// Принимает номер с пробелами, скобками и дефисами. Возвращает +цифры (7–15 цифр) или null.
export function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\+?[0-9\s()-]+$/.test(trimmed)) return null;
  const plus = trimmed.startsWith('+') ? '+' : '';
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return plus + digits;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Возвращает { поле: ключ перевода }; пустой объект, если всё верно.
export function validateContact(values) {
  const errors = {};
  if (!normalizePhone(values.phone)) errors.phone = 'assistant.phoneBad';
  if (!EMAIL_RE.test(String(values.email ?? '').trim())) errors.email = 'assistant.emailBad';
  if (!values.consent) errors.consent = 'assistant.consentNeeded';
  return errors;
}

export function buildContact({ phone, email, consent }) {
  return {
    phone: normalizePhone(phone),
    email: String(email).trim(),
    consent: Boolean(consent),
  };
}

// Делит текст на фразы и относит каждую к мыслям или задачам. Не больше MAX_POINTS.
export function extractPoints(text) {
  const sentences = String(text ?? '')
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .slice(0, MAX_POINTS);
  const tasks = sentences.filter((s) => TASK_RE.test(s));
  const thoughts = sentences.filter((s) => !TASK_RE.test(s));
  return { thoughts, tasks };
}
