// Вход, регистрация и выход через серверную авторизацию. Пароль отправляется только по HTTPS в теле POST.
import { t } from '../i18n/index.js';
import { esc, field, pageHead, toast } from '../ui.js';
import { go } from '../router.js';
import { login, register, currentUser, logout } from '../auth-client.js';
import { hydrateProgress, clearProgress } from '../progress-client.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Коды сервера переводятся в тексты интерфейса. Сырые коды пользователю не показываем.
const MESSAGES = {
  invalid_credentials: 'auth.loginFailed',
  too_many_attempts: 'auth.tooMany',
  email_taken: 'auth.emailTaken',
  password_too_short: 'auth.weakPassword',
  password_too_long: 'auth.weakPassword',
  invalid_email: 'auth.emailInvalid',
  network: 'auth.network',
};

export function authErrorText(code) {
  return t(MESSAGES[code] || 'auth.genericError');
}

function showFieldErrors(form, errors) {
  form.querySelectorAll('.field__error').forEach((n) => n.remove());
  for (const [key, msg] of Object.entries(errors)) {
    const holder = form.querySelector(`#${key}`)?.closest('.field');
    if (holder) holder.insertAdjacentHTML('beforeend', `<p class="field__error">${esc(msg)}</p>`);
  }
}

export function renderLogin() {
  return `${pageHead(t('auth.loginTitle'), t('auth.loginLead'))}
    <form id="login-form" class="form" novalidate>
      ${field({ id: 'email', label: t('auth.email'), type: 'email', required: true })}
      ${field({ id: 'password', label: t('auth.password'), type: 'password', required: true })}
      <p id="form-status" role="alert"></p>
      <button class="btn btn--primary" type="submit">${esc(t('auth.loginSubmit'))}</button>
    </form>
    <p class="muted"><a href="#/reset">${esc(t('auth.forgot'))}</a></p>
    <p class="muted">${esc(t('auth.toRegister'))} <a href="#/register">${esc(t('auth.registerSubmit'))}</a></p>`;
}

export function bindLogin() {
  const form = document.getElementById('login-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    const errors = {};
    if (!EMAIL_RE.test(email)) errors.email = t('auth.emailInvalid');
    if (!password) errors.password = t('auth.password');
    if (Object.keys(errors).length) return showFieldErrors(form, errors);
    try {
      await login(email, password);
      await hydrateProgress();
      form.password.value = '';
      toast(t('auth.loggedIn'));
      go('#/account');
    } catch (error) {
      form.password.value = '';
      document.getElementById('form-status').textContent = authErrorText(error.code);
    }
  });
}

export function renderRegister() {
  return `${pageHead(t('auth.registerTitle'), t('auth.registerLead'))}
    <form id="register-form" class="form" novalidate>
      ${field({ id: 'name', label: t('auth.name'), required: false })}
      ${field({ id: 'email', label: t('auth.email'), type: 'email', required: true })}
      ${field({ id: 'password', label: t('auth.password'), type: 'password', required: true, hint: t('reset.passwordHint') })}
      <label class="check"><input type="checkbox" id="consent" required> ${esc(t('auth.consentText'))}</label>
      <p id="form-status" role="alert"></p>
      <button class="btn btn--primary" type="submit">${esc(t('auth.registerSubmit'))}</button>
    </form>`;
}

export function bindRegister() {
  const form = document.getElementById('register-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = form.querySelector('#name').value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const errors = {};
    if (!EMAIL_RE.test(email)) errors.email = t('auth.emailInvalid');
    if (password.length < 12) errors.password = t('auth.weakPassword');
    if (!form.consent.checked) errors.consent = t('auth.consentText');
    if (Object.keys(errors).length) return showFieldErrors(form, errors);
    try {
      await register({ name, email, password });
      await hydrateProgress();
      form.reset();
      toast(t('auth.registerDone'));
      go('#/account');
    } catch (error) {
      document.getElementById('form-status').textContent = authErrorText(error.code);
    }
  });
}

export async function signOut() {
  await logout();
  clearProgress();
  toast(t('auth.loggedOut'));
  go('#/');
}

export function gateLogin() {
  return currentUser() === null;
}
