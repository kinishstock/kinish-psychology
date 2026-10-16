// Валидация форм. Возвращает объект { поле: текст ошибки }; пустой объект = всё верно.
import { t } from './i18n/index.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;

export function validateContact(values) {
  const errors = {};
  if (!values.name?.trim()) errors.name = t('val.name');
  if (!EMAIL_RE.test(values.email?.trim() || '')) errors.email = t('val.email');
  if (values.message && values.message.length > 1000) errors.message = t('val.message');
  if (!values.consent) errors.consent = t('val.consentDemo');
  return errors;
}

export function validateRegistration(values) {
  const errors = validateContact({ ...values, message: '' });
  if (!values.consent) errors.consent = t('val.consentRegister');
  return errors;
}

export function validateContactRecord(values) {
  const errors = {};
  if (!values.name?.trim()) errors.name = t('val.contactName');
  if (values.email && !EMAIL_RE.test(values.email.trim())) errors.email = t('val.emailBad');
  if (values.phone && !PHONE_RE.test(values.phone.trim())) errors.phone = t('val.phoneBad');
  return errors;
}
