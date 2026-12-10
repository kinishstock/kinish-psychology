import { markSvg } from './brand-mark.js';
// Точка входа: таблица маршрутов, оболочки (публичная / кабинет клиента / команда) и проверка демо-доступа.
import { route, resolve, currentHash, onRouteChange, go, migrateHash, interceptLinks } from './router.js';
import { esc, emptyState, toast, urgentHtml } from './ui.js';
import { currentUser, loadSession } from './auth-client.js';
import { hydrateProgress } from './progress-client.js';
import * as auth from './pages/auth.js';
import * as pub from './pages/public.js';
import { initMotion, withPageTransition } from './motion.js';
import { initDepth } from './depth.js';
import { assistantButtonHtml, initAssistant } from './assistant.js';
import { socialBlockHtml, quickExitHtml, initQuickExit } from './social.js';
import { t, tl, getLang, setLang, LANGS, applyDocumentLang } from './i18n/index.js';
import { draftFor, fillTokens } from './legal-content.js';
import * as acc from './pages/account.js';

const PUBLIC_NAV_KEYS = [
  ['/courses', 'nav.courses'], ['/services', 'nav.services'], ['/about', 'nav.about'], ['/contacts', 'nav.contacts'],
];
const publicNav = () => PUBLIC_NAV_KEYS.map(([href, key]) => [href, t(key)]);

const ACCOUNT_NAV = [
  ['/account', 'nav.account.home'], ['/account/profile', 'nav.account.profile'], ['/account/courses', 'nav.account.courses'],
  ['/account/catalog', 'nav.account.catalog'], ['/account/progress', 'nav.account.progress'], ['/account/tasks', 'nav.account.tasks'],
  ['/account/results', 'nav.account.results'], ['/account/consultations', 'nav.account.consultations'],
  ['/account/purchases', 'nav.account.purchases'], ['/account/settings', 'nav.account.settings'],
];

const LEGAL_KEYS = { privacy: 'legal.privacy', offer: 'legal.offer', consent: 'legal.consent', refund: 'legal.refund' };
// Описания страниц для поисковиков и соцсетей (меняются при смене маршрута и языка).
const META_KEYS = { '/': 'meta.home', '/about': 'meta.about', '/services': 'meta.services', '/courses': 'meta.courses', '/exercises': 'meta.exercises', '/articles': 'meta.articles', '/contacts': 'meta.contacts', '/practice': 'meta.practice', '/tests': 'tests.lead' };

// Регистрация маршрута: area — оболочка, section — раздел для проверки демо-роли.
const add = (pattern, area, section, render, bind) => route(pattern, { area, section, render, bind });

add('/', 'public', null, pub.renderHome, pub.bindHome);
add('/about', 'public', null, pub.renderAbout);
add('/directions/:id', 'public', null, pub.renderDirection);
add('/services', 'public', null, pub.renderServices);
add('/courses', 'public', null, pub.renderCourses);
add('/programs/:id', 'public', null, pub.renderProgram);
add('/courses/:id', 'public', null, pub.renderCourseDetail, pub.bindCourseDetail);
add('/exercises', 'public', null, pub.renderExercises);
add('/exercises/:id', 'public', null, pub.renderExerciseDetail, pub.bindExerciseDetail);
add('/articles', 'public', null, pub.renderArticles);
add('/directions', 'public', null, pub.renderDirections);
add('/contacts', 'public', null, pub.renderContacts, pub.bindContacts);
add('/practice', 'public', null, pub.renderPractice);
add('/tests', 'public', null, pub.renderTests, pub.bindTests);
add('/help', 'public', null, pub.renderHelp);
add('/register', 'public', null, auth.renderRegister, auth.bindRegister);
add('/login', 'public', null, auth.renderLogin, auth.bindLogin);
add('/reset', 'public', null, pub.renderResetRequest, pub.bindResetRequest);
add('/reset/:token', 'public', null, pub.renderResetConfirm, pub.bindResetConfirm);
add('/legal/:doc', 'public', null, (p) => legalPage(p.doc));

add('/account', 'account', null, acc.renderAccountHome);
add('/account/profile', 'account', null, acc.renderAccountSettings, acc.bindAccountSettings);
add('/account/courses', 'account', null, acc.renderAccountCourses);
add('/account/courses/:id', 'account', null, acc.renderAccountCourse);
add('/account/courses/:id/lessons/:lessonId', 'account', null, acc.renderAccountLesson, acc.bindAccountLesson);
add('/account/catalog', 'account', null, acc.renderAccountCatalog);
add('/account/progress', 'account', null, acc.renderAccountProgress);
add('/account/tasks', 'account', null, acc.renderAccountTasks);
add('/account/results', 'account', null, acc.renderAccountResults);
add('/account/consultations', 'account', null, acc.renderAccountConsultations);
add('/account/purchases', 'account', null, acc.renderAccountPurchases);
add('/account/settings', 'account', null, acc.renderAccountSettings, acc.bindAccountSettings);




function legalPage(doc) {
  const key = LEGAL_KEYS[doc];
  if (!key) return emptyState(t('legal.notFound'));
  const lang = getLang();
  const draft = draftFor(lang, doc);
  const sections = draft.sections.map((s) => `<section><h2>${esc(fillTokens(s.heading))}</h2>${s.paragraphs.map((p) => `<p>${esc(fillTokens(p))}</p>`).join('')}</section>`).join('');
  return `<h1>${esc(t(key))}</h1><div class="demo-banner"><strong>${t('legal.draftLabel')}</strong> ${t('legal.draftNotice')}</div>${sections}`;
}

const $ = (sel) => document.querySelector(sel);

function langSwitch() {
  const current = getLang();
  const options = LANGS.map((l) => `<option value="${l.code}" ${l.code === current ? 'selected' : ''}>${l.label}</option>`).join('');
  return `<select id="lang" class="lang" aria-label="${t('a11y.lang')}">${options}</select>`;
}

function publicShell(main) {
  const link = ([href, label]) => `<li><a href="${href}">${label}</a></li>`;
  const about = [["/", t('nav.home')], ["/about", t('nav.about')], ["/practice", t('practice.nav')], ["/contacts", t('nav.contacts')], currentUser() ? ["/account", t('auth.navAccount')] : ["/login", t('auth.navLogin')]];
  const services = [["/services", t('nav.services')], ["/courses", t('nav.courses')], ["/exercises", t('nav.exercises')], ["/articles", t('nav.articles')]];
  const help = [["/tests", t('tests.nav')], ["/help", t('help.title')]];
  const legal = Object.entries(LEGAL_KEYS).map(([k, key]) => [`/legal/${k}`, t(key)]);
  const group = (id, items) => `<nav class="footer-group" aria-label="${t(id)}"><h2>${t(id)}</h2><ul>${items.map(link).join('')}</ul></nav>`;
  return `
    <a class="skip" href="#main">${t('a11y.skip')}</a>
    <header class="site-header">
      <a class="brand" href="/">${markSvg('brand__mark')}<span>Dr. Kinish</span></a>
      <div class="header-actions">
        ${quickExitHtml()}
        <button class="btn btn--small menu-toggle" type="button" data-menu aria-expanded="false" aria-controls="site-panel">${t('a11y.menu')}</button>
      </div>
      <div id="site-panel" class="header-panel">
        <nav class="nav" aria-label="${t('a11y.mainNav')}">${publicNav().map(([h, label]) => `<a href="${h}">${label}</a>`).join('')}</nav>
        <div class="header-tools">
          ${assistantButtonHtml()}
          <a class="btn btn--small btn--primary" href="/contacts">${t('header.book')}</a>
          ${langSwitch()}
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1">${main}</main>
    <footer class="site-footer">
      ${socialBlockHtml()}
      ${location.pathname.startsWith('/help') ? '' : `<p class="notice"><strong>${t('footer.urgentTitle')}</strong> ${urgentHtml()}</p>`}
      <div class="footer-groups">
        ${group('footer.groupAbout', about)}
        ${group('footer.groupServices', services)}
        ${group('footer.groupHelp', help)}
        ${group('footer.groupLegal', legal)}
      </div>
      <p>${quickExitHtml()}</p>
    </footer>`;
}

function cabinetShell(navHtml, main, title) {
  return `
    <a class="skip" href="#main">${t('a11y.skip')}</a>
    <header class="site-header site-header--cabinet">
      <a class="brand" href="/">${markSvg('brand__mark')}<span>Dr. Kinish</span></a>
      <span class="cabinet-title">${esc(title)}</span>
      <a href="/">${t('shell.toSite')}</a>
    </header>
    <div class="layout">
      <aside class="sidebar">${navHtml}</aside>
      <main id="main" tabindex="-1">${main}</main>
    </div>`;
}

function accountNav(current) {
  return `<nav aria-label="${t('shell.accountNav')}">${ACCOUNT_NAV.map(([h, key]) => `<a href="${h}" ${h === current ? 'aria-current="page"' : ''}>${t(key)}</a>`).join('')}</nav>`;
}

function gate(title, text, href, label) {
  return emptyState(title, text) + `<p><a class="btn btn--primary" href="${href}">${label}</a></p>`;
}

function guardAndRender(hit) {
  const { area } = hit.handler;
  if (area === 'account' && !currentUser()) {
    return { area, html: gate(t('auth.gateTitle'), t('auth.gateText'), '/login', t('auth.gateLogin')) };
  }
  return { area };
}

function paintRoute() {
  const { path, query } = currentHash();
  const hit = resolve(path, query);
  const app = $('#app');

  applyDocumentLang();
  if (!hit) {
    app.innerHTML = publicShell(emptyState(t('page.notFoundTitle'), t('page.notFoundText')) + `<p><a href="/">${t('page.toHome')}</a></p>`);
    bindLangSwitch();
    return;
  }

  const { area, html: override, bind: gateBind } = guardAndRender(hit);
  const params = hit.params;
  const handler = hit.handler;
  let main = override ?? handler.render(params);

  if (area === 'public' || area === 'legal') {
    app.innerHTML = publicShell(main);
    bindLangSwitch();
  } else if (area === 'account') {
    app.innerHTML = cabinetShell(accountNav(`#${path}`), main, t('shell.accountTitle'));
  }

  if (override === undefined && handler.bind) handler.bind(params);
  if (gateBind) gateBind(params);
  const pageTitle = titleFor(path);
  document.title = pageTitle ? `${pageTitle} · Dr. Kinish` : 'Dr. Kinish';
  document.getElementById('canonical')?.setAttribute('href', location.origin + location.pathname);
  // Каждая страница получает своё описание (или общее), чтобы не оставалось описание прошлой страницы.
  const metaKey = META_KEYS[path] ?? 'meta.home';
  document.querySelector('meta[name="keywords"]')?.setAttribute('content', t('meta.keywords'));
  for (const sel of ['meta[name="description"]', 'meta[property="og:description"]']) {
    const el = document.querySelector(sel);
    if (el) el.content = t(metaKey);
  }
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  initMotion(app);
  $('#main')?.focus({ preventScroll: true });
}

// Меню на телефоне: открывает и закрывает список разделов шапки.
document.addEventListener('click', (event) => {
  const button = event.target.closest?.('[data-menu]');
  if (!button) return;
  const header = button.closest('.site-header');
  const open = header.classList.toggle('is-open');
  button.setAttribute('aria-expanded', String(open));
});

function bindLangSwitch() {
  $('#lang')?.addEventListener('change', (event) => {
    setLang(event.target.value);
    go(window.location.pathname + window.location.search);
  });
}

function titleFor(path) {
  const map = { '/': 'nav.home', '/about': 'nav.about', '/services': 'nav.services', '/courses': 'nav.courses', '/exercises': 'nav.exercises', '/articles': 'nav.articles', '/news': 'news.title', '/contacts': 'nav.contacts', '/practice': 'practice.nav', '/tests': 'tests.nav', '/help': 'help.title' };
  if (map[path]) return t(map[path]);
  const cabinet = { '/account': 'shell.clientTitleShort' };
  return cabinet[path] ? t(cabinet[path]) : '';
}

// Смена страницы — с переходом (если поддерживается); движение отключается через reduced-motion.
function renderRoute() {
  withPageTransition(paintRoute);
}

migrateHash();
interceptLinks();
onRouteChange(renderRoute);

loadSession().then(hydrateProgress).catch(() => {}).finally(renderRoute);
initDepth();
initAssistant();
initQuickExit();

// Офлайн-кэш оболочки. Ошибки регистрации не мешают работе сайта.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('SW не зарегистрирован:', error));
}
