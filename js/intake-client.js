import { LEGAL_VERSION } from './legal-content.js';
// Отправка заявки с сайта на сервер. Браузер не хранит контакты: данные уходят только в API.
// Текст обращения сюда не передаётся. Поля фиксированы: лишние ключи не отправляются.
export function buildIntakePayload({ name = '', phone = '', email = '', channel = 'text', preferredSlot = '', consent = false, language, textVersion = LEGAL_VERSION }) {
  return {
    name: String(name).trim(),
    phone: String(phone).trim(),
    email: String(email).trim(),
    channel,
    preferredSlot: String(preferredSlot).trim(),
    consent: consent === true,
    textVersion,
    language,
  };
}

// Возвращает true при успехе, иначе бросает ошибку с кодом сервера (не с данными заявки).
export async function sendIntake(payload, fetchImpl = fetch) {
  const response = await fetchImpl('/api/contact-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `http_${response.status}`);
  }
  return true;
}
