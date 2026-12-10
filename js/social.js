// Ссылки на соцсети и быстрый выход. Адреса заполняются в SOCIAL_LINKS: пустой адрес — ссылка не показывается.
import { t, getLang } from './i18n/index.js';
import { bioFor } from './about-bio.js';
import { esc } from './ui.js';

export const SOCIAL_LINKS = [
  { id: 'instagram', label: 'Instagram', url: 'https://instagram.com/drkinish' },
  { id: 'facebook', label: 'Facebook', url: 'https://facebook.com/drkinish' },
  { id: 'threads', label: 'Threads', url: 'https://threads.net/@drkinish' },
  { id: 'telegram', label: 'Telegram', url: 'https://t.me/drkinish' },
  { id: 'tiktok', label: 'TikTok', url: 'https://tiktok.com/@drkinish' },
  { id: 'youtube', label: 'YouTube', url: 'https://youtube.com/@drkinish' },
  { id: 'pinterest', label: 'Pinterest', url: 'https://pinterest.com/drkinish' },
  { id: 'snapchat', label: 'Snapchat', url: 'https://snapchat.com/add/drkinish' },
  { id: 'x', label: 'X', url: 'https://x.com/drkinish' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/drkinish' },
  { id: 'whatsapp', label: 'WhatsApp', url: 'https://chat.whatsapp.com/JtZ6m1EZSFu3RofU7TD1Xc' },
];

// Оставляет только ссылки с адресом, адрес должен быть https.
export function visibleSocialLinks(list = SOCIAL_LINKS) {
  return list.filter((item) => typeof item.url === 'string' && /^https:\/\/\S+$/.test(item.url.trim()));
}

// Куда уходит быстрый выход: нейтральный сайт, текущая страница в истории не остаётся.
// Google не принимает параметр темы в ссылке: тёмный режим задаёт сама система или браузер посетителя.
export const QUICK_EXIT_URL = 'https://www.google.com/';

export function socialBlockHtml() {
  const links = visibleSocialLinks();
  if (!links.length) return '';
  const items = links.map((item) => `<li><a href="${esc(item.url.trim())}" target="_blank" rel="noopener noreferrer me">${esc(item.label)}</a></li>`).join('');
  return `<nav class="social" aria-label="${esc(t('social.title'))}"><p class="social__cta">${esc(bioFor(getLang()).cta)}</p><h2 class="social__title">${esc(t('social.title'))}</h2><ul>${items}</ul></nav>`;
}

export function quickExitHtml() {
  return `<button class="quick-exit" type="button" data-quick-exit title="${esc(t('social.quickExitHint'))}">${esc(t('social.quickExit'))}</button>`;
}

export function initQuickExit() {
  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('[data-quick-exit]')) return;
    // replace не оставляет страницу сайта в истории браузера.
    window.location.replace(QUICK_EXIT_URL);
  });
}
