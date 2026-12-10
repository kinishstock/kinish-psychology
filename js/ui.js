// Общие HTML-хелперы. Любые пользовательские строки проходят через esc().
import { t } from './i18n/index.js';
import { formatMoney } from './currency.js';

// Строка про экстренную службу: слова службы — ссылка на страницу помощи.
export function urgentHtml() {
  return t('footer.urgentText', { service: `<a class="urgent-link" href="/help">${esc(t('footer.urgentService'))}</a>` });
}
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Суммы в данных — в рублях; показываем в выбранной валюте.
export function money(value) {
  return formatMoney(value);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function emptyState(title, text = '') {
  return `<div class="empty"><p class="empty__title">${esc(title)}</p>${text ? `<p class="muted">${esc(text)}</p>` : ''}</div>`;
}

export function loadingState(text = 'Загружаем…') {
  return `<div class="loading" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span>${esc(text)}</div>`;
}

export function errorState(text = 'Что-то пошло не так. Обновите страницу.') {
  return `<div class="alert alert--error" role="alert">${esc(text)}</div>`;
}


export function pageHead(title, lead = '', variant = '') {
  return `<header class="page-head ${variant}"><h1>${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</header>`;
}

export function statCard(label, value, hint = '') {
  return `<div class="stat"><span class="stat__label">${esc(label)}</span><span class="stat__value">${esc(value)}</span>${hint ? `<span class="stat__hint">${esc(hint)}</span>` : ''}</div>`;
}

export function progressBar(percent, label) {
  const safe = Math.max(0, Math.min(100, Math.round(percent)));
  return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${safe}" aria-label="${esc(label)}"><span style="width:${safe}%"></span></div>`;
}

export function field({ id, label, type = 'text', value = '', required = false, hint = '', error = '', options = null, placeholder = '' }) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  const attrs = `id="${esc(id)}" name="${esc(id)}" ${required ? 'required aria-required="true"' : ''} ${describedBy ? `aria-describedby="${describedBy}"` : ''} ${error ? 'aria-invalid="true"' : ''}`;
  let control;
  if (type === 'textarea') {
    control = `<textarea ${attrs} rows="4" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  } else if (type === 'select') {
    control = `<select ${attrs}>${(options || []).map((o) => `<option value="${esc(o.value ?? o)}" ${(o.value ?? o) === value ? 'selected' : ''}>${esc(o.label ?? o)}</option>`).join('')}</select>`;
  } else {
    control = `<input type="${esc(type)}" value="${esc(value)}" ${attrs} placeholder="${esc(placeholder)}">`;
  }
  return `<div class="field ${error ? 'field--error' : ''}">
    <label for="${esc(id)}">${esc(label)}${required ? ' <span aria-hidden="true">*</span>' : ''}</label>
    ${control}
    ${hint ? `<p class="hint" id="${esc(id)}-hint">${esc(hint)}</p>` : ''}
    ${error ? `<p class="field__error" id="${esc(id)}-error">${esc(error)}</p>` : ''}
  </div>`;
}

export function toast(message) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const node = document.createElement('div');
  node.className = 'toast';
  node.setAttribute('role', 'status');
  node.textContent = message;
  host.appendChild(node);
  setTimeout(() => node.remove(), 3200);
}
