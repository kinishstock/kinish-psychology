import { markSvg } from '../brand-mark.js';
// Публичный сайт: главная, услуги, курсы, упражнения, материалы, контакты, регистрация.
// Все видимые тексты идут через t() и tl() из js/i18n; данные курсов и услуг — через data-text с откатом на data.js.
import { bioFor } from '../about-bio.js';
import { DIRECTION_IDS, DIRECTION_TEXTS } from '../directions.js';
import { COURSES, PROGRAMS, TELEGRAM_COURSE_URL, EXERCISES, ARTICLES, SERVICES, ADVANTAGES } from '../data.js';
import { esc, money, emptyState, pageHead, field, toast, statCard } from '../ui.js';
import { go } from '../router.js';
import { courseProgressPercent } from '../demo.js';
import { progressSnapshot, saveExerciseResult } from '../progress-client.js';
import { validateContact } from '../validation.js';
import { checkinHtml, bindCheckin } from '../checkin.js';
import { buildIntakePayload, sendIntake } from '../intake-client.js';
import { requestPasswordReset, confirmPasswordReset } from '../auth-client.js';
import { scorePhq9, PHQ9_SOURCE, PHQ9_ITEM_COUNT } from '../phq9.js';
import { t, tl, contentList, getLang } from '../i18n/index.js';
import { pickForLang } from '../news-pick.js';
import {
  courseTitle, courseShort, courseDescription, courseLevel, blockTitle, blockTopics, exerciseTitle, exerciseDescription,
  serviceTitle, serviceFormat, articleTitle, moduleTitle, lessonTitle,
} from '../i18n/data-text.js';

export function renderHome() {
  const accent = `<span class="hand-mark">${esc(t('home.accent'))}</span>`;
  return `
    <section class="hero">
      <div>
        <p class="eyebrow">${esc(t('home.eyebrow'))}</p>
        <h1>${t('home.title', { accent })}</h1>
        <p class="lead">${esc(t('home.lead'))}</p>
        <div class="actions">
          <a class="btn btn--primary" href="/contacts">${esc(t('home.book'))}</a>
          <a class="btn" href="/register">${esc(t('home.account'))}</a>
        </div>
      </div>
      ${heroArt()}
    </section>
    <div class="band" data-reveal>
    <section class="section" aria-labelledby="h-services">
      <p class="eyebrow">${esc(t('home.servicesEyebrow'))}</p>
      <h2 id="h-services">${esc(t('home.servicesTitle'))}</h2>
      <div class="grid grid--3">${SERVICES.map((s, i) => serviceCard(s, i)).join('')}</div>
      <p><a href="/services">${esc(t('home.servicesAll'))}</a></p>
    </section>
    <section class="section" aria-labelledby="h-ex">
      <p class="eyebrow">${esc(t('home.exEyebrow'))}</p>
      <h2 id="h-ex">${esc(t('home.exTitle'))}</h2>
      <div class="grid grid--2">${EXERCISES.map((e, i) => exerciseCard(e, i)).join('')}</div>
    </section>
    </div>
    <section class="section" aria-label="${esc(t('home.stepsSpec'))}" data-reveal>
      <p class="spec">${esc(t('home.stepsSpec'))}</p>
      ${flowDiagram()}
    </section>
    <section class="section" aria-labelledby="h-courses">
      <p class="eyebrow">${esc(t('home.coursesEyebrow'))}</p>
      <h2 id="h-courses">${esc(t('home.coursesTitle'))}</h2>
      <div class="grid grid--3">${PROGRAMS.map((b, i) => programCard(b, i)).join('')}</div>
    </section>
    <section class="section" aria-labelledby="h-about" data-reveal>
      <p class="eyebrow">${esc(t('home.aboutEyebrow'))}</p>
      <h2 id="h-about">${esc(t('home.aboutTitle'))}</h2>
      <p class="lead">${esc(t('home.aboutLead'))}</p>
      <p><a href="/about">${esc(t('home.aboutMore'))}</a></p>
    </section>
    <section class="section" aria-labelledby="h-art">
      <p class="eyebrow" data-reveal>${esc(t('home.articlesEyebrow'))}</p>
      <h2 id="h-art">${esc(t('home.articlesTitle'))}</h2>
      <ul class="list">${ARTICLES.map((a) => `<li class="card">${esc(articleTitle(a))} <span class="muted">${esc(t('card.readShort', { n: a.readMinutes }))}</span></li>`).join('')}</ul>
    </section>
    <section class="cta" aria-labelledby="h-cta" data-reveal>
      <h2 id="h-cta">${esc(t('home.ctaTitle'))}</h2>
      <p>${esc(t('home.ctaText'))}</p>
      <a class="btn btn--primary" href="/register">${esc(t('home.ctaButton'))}</a>
    </section>`;
}

// Схема процесса в стиле технической инфографики: кольца-узлы, шкала, выноски, стрелки.
// Декоративна (aria-hidden): смысл дублирует текстовый список шагов ниже.
function flowDiagram() {
  const centers = [160, 480, 800];
  let ticks = '';
  for (let x = 40; x <= 920; x += 20) {
    const len = (x - 40) % 100 === 0 ? 12 : 6;
    ticks += `<line class="flow__tick" x1="${x}" y1="180" x2="${x}" y2="${180 - len}"/>`;
  }
  const nodes = centers.map((cx, i) => `
    <line class="flow__leader flow__draw" pathLength="1" x1="${cx}" y1="56" x2="${cx}" y2="34"/>
    <text class="flow__label" x="${cx}" y="26" text-anchor="middle">${esc(t(`steps.${i + 1}.title`))}</text>
    <circle class="flow__ring flow__draw" pathLength="1" cx="${cx}" cy="100" r="44"/>
    <text class="flow__num" x="${cx}" y="108" text-anchor="middle">0${i + 1}</text>`).join('');
  const links = centers.slice(0, -1).map((cx, i) => `
    <line class="flow__link flow__draw" pathLength="1" x1="${cx + 52}" y1="100" x2="${centers[i + 1] - 52}" y2="100" marker-end="url(#flow-arrow)"/>`).join('');
  return `<svg class="flow" viewBox="0 0 960 200" aria-hidden="true" focusable="false">
    <defs><marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="flow__arrow" d="M0 0 L10 5 L0 10" fill="none" stroke-width="1.2"/></marker></defs>
    <line class="flow__axis" x1="40" y1="180" x2="920" y2="180"/>
    ${ticks}${links}${nodes}
  </svg>`;
}

// Декоративная иллюстрация: мягкие круги и волна, без текста. Скрыта от программ чтения экрана.
function heroArt() {
  return markSvg('hero__art');
}

function serviceCard(service, i = 0) {
  return `<article class="card" data-reveal style="--d:${i * 120}ms"><h3>${esc(serviceTitle(service))}</h3><p class="muted">${esc(serviceFormat(service))}</p></article>`;
}

function programCard(block, i = 0) {
  return `<article class="card" data-reveal style="--d:${i * 120}ms">
    <h3><a href="/programs/${esc(block.id)}">${esc(blockTitle(block))}</a></h3>
    <p><a class="btn btn--small" href="/programs/${esc(block.id)}">${esc(t('programs.open'))}</a></p>
  </article>`;
}

function courseCard(course, i = 0) {
  return `<article class="card" data-reveal style="--d:${i * 120}ms">
    <h3><a href="/courses/${esc(course.id)}">${esc(courseTitle(course))}</a></h3>
    <p>${esc(courseShort(course))}</p>
    <p class="muted">${money(course.price)}</p>
    <p><a class="btn btn--small" href="/courses/${esc(course.id)}">${esc(t('programs.more'))}</a></p>
  </article>`;
}

function exerciseCard(ex, i = 0) {
  return `<article class="card" data-reveal style="--d:${i * 120}ms">
    <h3><a href="/exercises/${esc(ex.id)}">${esc(exerciseTitle(ex))}</a></h3>
    <p>${esc(exerciseDescription(ex))}</p>
    <p class="muted">${esc(t('card.minutes', { n: ex.minutes }))}</p>
  </article>`;
}

function advantages() {
  const local = contentList('advantages');
  return `<div class="grid grid--2">${ADVANTAGES.map((a, i) => `<article class="card"><p class="muted">0${i + 1}</p><h3>${esc(local[i]?.title ?? tl(a.title))}</h3><p>${esc(local[i]?.text ?? tl(a.text))}</p></article>`).join('')}</div>`;
}

export function renderAbout() {
  const b = bioFor(getLang());
  const renderBlock = (x) => (x.h ? `<h2>${esc(x.h)}</h2>` : x.ul ? `<ul>${x.ul.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>` : `<p class="${x.cls ?? ''}">${esc(x.p)}</p>`);
  const introHtml = b.intro ? `<div class="prose">${b.intro.map(renderBlock).join('')}</div>` : '';
  const topHtml = b.intro ? '' : `<div class="prose">
      <p class="muted">${esc(b.roles)}</p>
      <p>${esc(b.explore)}</p>
      <p>${esc(b.problems)}</p>
      <p>${esc(b.approach)}</p>
    </div>`;
  const bottomHtml = b.intro ? `<div class="prose">
      <p class="muted">${esc(b.roles)}</p>
      <p>${esc(b.explore)}</p>
      <p>${esc(b.problems)}</p>
      <p>${esc(b.approach)}</p>
    </div>` : '';
  return `${pageHead(t('about.title'), b.lead)}
    <img class="about-photo" src="/img/author.jpg" width="900" height="900" alt="${esc(t('about.photoAlt'))}" loading="lazy">
    ${introHtml}${topHtml}
    <section class="section grid grid--2" data-reveal>
      <article class="card"><h2>${esc(b.titles.path)}</h2><p>${esc(b.path)}</p></article>
      <article class="card"><h2>${esc(b.titles.position)}</h2><p>${esc(b.faith)}</p><p>${esc(b.against)}</p></article>
    </section>
    ${b.intro ? '' : `<div class="prose">${b.background ? `<p>${esc(b.background)}</p>` : ''}${b.education ? `<p class="muted">${esc(b.education)}</p>` : ''}</div>`}
    <section class="section" data-reveal><div class="card"><h2>${esc(b.titles.advice)}</h2><p>${esc(b.frequency)}</p></div></section>
    ${bottomHtml}
`;
}

// Страница одного направления: что это, что изучает, как применяется. Тексты — в js/directions.js.
export function renderDirection({ id }) {
  const lang = getLang();
  const texts = DIRECTION_TEXTS[lang] ?? DIRECTION_TEXTS.ru;
  const idx = DIRECTION_IDS.indexOf(id);
  if (idx < 0) return `${pageHead(texts.labels.notFound)}<p><a class="link-arrow" href="/about">${esc(texts.labels.back)}</a></p>`;
  const item = texts.items[idx];
  const name = bioFor(lang).studies[idx];
  return `${pageHead(name)}
    <div class="prose">
      <section class="section" data-reveal><h2>${esc(texts.labels.what)}</h2><p>${esc(item.what)}</p></section>
      <section class="section" data-reveal><h2>${esc(texts.labels.studies)}</h2><p>${esc(item.studies)}</p></section>
      <section class="section" data-reveal><h2>${esc(texts.labels.applied)}</h2><p>${esc(item.applied)}</p></section>
    </div>
    <p><a class="link-arrow" href="/about">${esc(texts.labels.back)}</a></p>`;
}

// Тест PHQ-9 с источниками. Ответы не сохраняются; результат показывается только на экране.
export function renderTests() {
  const questions = Array.from({ length: PHQ9_ITEM_COUNT }, (_, i) => i + 1).map((n) => `
    <fieldset class="options phq__item" data-q="${n}">
      <legend>${n}. ${esc(t(`tests.q${n}`))}</legend>
      ${[0, 1, 2, 3].map((v) => `<label class="option"><input type="radio" name="q${n}" value="${v}"> ${esc(t(`tests.freq${v}`))}</label>`).join('')}
    </fieldset>`).join('');
  const func = [0, 1, 2, 3].map((v) => `<label class="option"><input type="radio" name="func" value="${v}"> ${esc(t(`tests.func${v}`))}</label>`).join('');
  // Источники свёрнуты, чтобы тест был виден сразу; ссылки и цитата остаются на странице.
  return `${pageHead(t('tests.title'), t('tests.lead'))}
    <section class="section" aria-labelledby="h-checkin" data-reveal>
      <p class="eyebrow">${esc(t('home.checkinEyebrow'))}</p>
      <h2 id="h-checkin">${esc(t('home.checkinTitle'))}</h2>
      <p class="lead">${esc(t('home.checkinLead'))}</p>
      ${checkinHtml()}
    </section>
    <form id="phq-form" class="form" novalidate>
      <p>${esc(t('tests.intro'))}</p>
      ${questions}
      <fieldset class="options"><legend>${esc(t('tests.funcQ'))}</legend>${func}</fieldset>
      <div class="actions"><button class="btn btn--primary" type="submit">${esc(t('tests.submit'))}</button></div>
    </form>
    <div id="phq-result" class="card" role="status" aria-live="polite" tabindex="-1" hidden></div>
    <details class="section tests-sources">
      <summary><h2>${esc(t('tests.sourceTitle'))}</h2></summary>
      <p>${esc(t('tests.sourceText'))}</p>
      <p><a href="${PHQ9_SOURCE.official}" rel="noopener">${esc(t('tests.sourceLink'))}</a> · <a href="${PHQ9_SOURCE.doi}" rel="noopener">${esc(t('tests.citeLink'))}</a></p>
      <p class="muted">${esc(PHQ9_SOURCE.citation)}</p>
      <p class="muted">${esc(t('tests.translationNote'))}</p>
      <h3>${esc(t('tests.bandsTitle'))}</h3><p>${esc(t('tests.bandsText'))}</p>
    </details>`;
}

export function bindTests() {
  bindCheckin();
  const form = document.getElementById('phq-form');
  const out = document.getElementById('phq-result');
  if (!form || !out) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const answers = Array.from({ length: PHQ9_ITEM_COUNT }, (_, i) => {
      const checked = form.querySelector(`input[name="q${i + 1}"]:checked`);
      return checked ? Number(checked.value) : null;
    });
    const result = scorePhq9(answers);
    out.hidden = false;
    if (!result) {
      // Подсвечиваем первый неотвеченный вопрос и прокручиваем к нему.
      form.querySelectorAll('.phq__item').forEach((fs) => fs.classList.remove('is-missing'));
      answers.forEach((v, i) => {
        if (v === null) form.querySelector(`fieldset[data-q="${i + 1}"]`)?.classList.add('is-missing');
      });
      const field = form.querySelector('.phq__item.is-missing');
      out.innerHTML = `<p class="field__error">${esc(t('tests.incomplete'))}</p>`;
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field?.querySelector('input')?.focus();
      return;
    }
    out.innerHTML = `
      <h2>${esc(t('tests.resultTitle'))}</h2>
      <p><strong>${esc(t('tests.scoreOf', { n: result.total }))}</strong></p>
      <p>${esc(t(result.bandKey))}</p>
      ${result.item9 ? `<p class="notice"><strong>${esc(t('tests.item9Alert'))}</strong></p><p><a href="https://findahelpline.com" rel="noopener">findahelpline.com</a></p>` : ''}
      <p class="muted">${esc(t('tests.disclaimer'))}</p>
      <p><button class="btn" type="button" id="phq-retry">${esc(t('tests.retry'))}</button></p>`;
    out.scrollIntoView({ behavior: 'smooth', block: 'center' });
    out.focus({ preventScroll: true });
    out.querySelector('#phq-retry').addEventListener('click', () => {
      form.reset();
      out.hidden = true;
      form.querySelector('input')?.focus();
    });
  });
}

// Правила работы: формат, конфиденциальность, перенос, срочная помощь, данные и доступность.
export function renderPractice() {
  const blocks = [
    ['sessionTitle', 'sessionText'], ['confTitle', 'confText'], ['cancelTitle', 'cancelText'],
    ['notForTitle', 'notForText'], ['dataTitle', 'dataText'], ['accessTitle', 'accessText'],
  ];
  return `${pageHead(t('practice.title'), t('practice.lead'))}
    <div class="grid grid--2">${blocks.map(([h, x]) => `<article class="card"><h2>${esc(t(`practice.${h}`))}</h2><p>${esc(t(`practice.${x}`))}</p></article>`).join('')}</div>`;
}

export function renderServices() {
  return `${pageHead(t('services.title'), t('services.lead'))}
    <div class="grid grid--3">${SERVICES.map((s, i) => `<article class="card" data-reveal style="--d:${i * 120}ms"><h3>${esc(serviceTitle(s))}</h3><p class="muted">${esc(serviceFormat(s))}</p>${s.price ? `<p>${money(s.price)}</p>` : ''}<a class="btn" href="/contacts">${esc(t('services.book'))}</a></article>`).join('')}</div>`;
}

export function bindHome() {
}

export function renderCourses() {
  return `${pageHead(t('courses.title'))}
    <div class="grid grid--3">${PROGRAMS.map((b, i) => programCard(b, i)).join('')}</div>`;
}

export function renderProgram({ id }) {
  const block = PROGRAMS.find((b) => b.id === id);
  if (!block) return emptyState(t('course.notFound'), t('course.notFoundText')) + `<p><a href="/courses">${esc(t('course.toCatalog'))}</a></p>`;
  // Курс — название из блока. Ведёт в Telegram, пока ссылка не задана: название без ссылки.
  const items = blockTopics(block).map((title) => (TELEGRAM_COURSE_URL
    ? `<li><a href="${esc(TELEGRAM_COURSE_URL)}" target="_blank" rel="noopener">${esc(title)}</a></li>`
    : `<li>${esc(title)}</li>`)).join('');
  return `
    <nav class="crumbs"><a href="/courses">${esc(t('nav.courses'))}</a> / ${esc(blockTitle(block))}</nav>
    ${pageHead(blockTitle(block))}
    <section class="section"><h2>${esc(t('programs.coursesTitle'))}</h2>
      <ul class="course-list">${items}</ul>
    </section>`;
}

export function renderCourseDetail({ id }) {
  const course = COURSES.find((c) => c.id === id);
  if (!course) return emptyState(t('course.notFound'), t('course.notFoundText')) + `<p><a href="/courses">${esc(t('course.toCatalog'))}</a></p>`;
  const progress = progressSnapshot()[course.id];
  const owned = Boolean(progress?.owned);
  const percent = courseProgressPercent(course, progress);
  return `
    <nav class="crumbs"><a href="/courses">${esc(t('nav.courses'))}</a> / ${esc(courseTitle(course))}</nav>
    ${pageHead(courseTitle(course), courseDescription(course))}
    <p class="muted">${money(course.price)}</p>
    <p class="muted">${esc(t('course.videoLangs'))}</p>
    <ul class="course-facts">
      ${course.modules.length ? `<li>${esc(t('course.totalTime', { min: course.modules.flatMap((m) => m.lessons).reduce((sum, l) => sum + (l.minutes || 0), 0) }))}</li>` : ''}
      <li>${esc(t('course.format'))}</li>
      <li>${esc(t('course.refund'))}</li>
    </ul>
    <p class="muted">${esc(t('course.freeSoon'))}</p>
    <div class="actions">
      ${owned
        ? `<a class="btn btn--primary" href="/account/courses/${esc(course.id)}">${esc(t('course.open'))}</a>`
        : `<button class="btn btn--primary" id="buy-demo" type="button">${esc(t('course.buy'))}</button>`}
    </div>
    <div id="buy-note" class="note" role="status"></div>
    <section class="section"><h2>${esc(t('course.program'))}</h2>
      ${course.modules.map((m) => `<div class="card"><h3>${esc(moduleTitle(m))}</h3><ol>${m.lessons.map((l) => `<li>${esc(lessonTitle(l))} <span class="muted">(${esc(t('acc.minutes', { n: l.minutes }))})</span></li>`).join('')}</ol></div>`).join('')}
    </section>
    ${owned ? `<p class="muted">${esc(t('course.progress', { n: Math.round(percent) }))}</p>` : ''}`;
}

export function bindCourseDetail({ id }) {
  const course = COURSES.find((c) => c.id === id);
  const button = document.getElementById('buy-demo');
  if (!button || !course) return;
  button.addEventListener('click', async () => {
    // Покупка идёт через заказ на сервере. Доступ не выдаётся без подтверждённой оплаты, поэтому локального «владения» нет.
    const note = document.getElementById('buy-note');
    try {
      await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ productId: course.id }) });
      note.textContent = t('course.paymentUnavailable');
    } catch {
      note.textContent = t('course.paymentUnavailable');
    }
    button.disabled = true;
  });
}

export function renderExercises() {
  return `${pageHead(t('exercises.title'), t('exercises.lead'))}
    <div class="grid grid--2">${EXERCISES.map((e, i) => exerciseCard(e, i)).join('')}</div>`;
}

export function renderExerciseDetail({ id }) {
  const ex = EXERCISES.find((e) => e.id === id);
  if (!ex) return emptyState(t('exercise.notFound')) + `<p><a href="/exercises">${esc(t('exercise.toAll'))}</a></p>`;
  return `
    <nav class="crumbs"><a href="/exercises">${esc(t('nav.exercises'))}</a> / ${esc(exerciseTitle(ex))}</nav>
    ${pageHead(exerciseTitle(ex), exerciseDescription(ex))}
    <p class="muted">${esc(t('exercise.about', { n: ex.minutes }))}</p>
    <div id="wizard" class="wizard"></div>`;
}

export function bindExerciseDetail({ id }) {
  const ex = EXERCISES.find((e) => e.id === id);
  const host = document.getElementById('wizard');
  if (!ex || !host) return;
  const state = { step: 0, answers: {}, done: false };

  const draw = () => {
    if (state.done) return drawSummary();
    const step = ex.steps[state.step];
    const current = state.answers[step.id] ?? '';
    const input = step.type === 'text'
      ? field({ id: 'answer', label: tl(step.question), type: 'textarea', value: current, placeholder: tl(step.placeholder) })
      : `<fieldset class="options"><legend>${esc(tl(step.question))}</legend>${step.options.map((o) => `<label class="option"><input type="radio" name="answer" value="${esc(o)}" ${current === o ? 'checked' : ''}> ${esc(tl(o))}</label>`).join('')}</fieldset>`;
    host.innerHTML = `
      <p class="muted" aria-live="polite">${esc(t('wiz.step', { n: state.step + 1, m: ex.steps.length }))}</p>
      <progress max="${ex.steps.length}" value="${state.step + 1}" aria-label="${esc(t('a11y.progress'))}"></progress>
      ${input}
      <div class="actions">
        <button class="btn" type="button" id="back" ${state.step === 0 ? 'disabled' : ''}>${esc(t('wiz.back'))}</button>
        <button class="btn btn--primary" type="button" id="next">${esc(state.step === ex.steps.length - 1 ? t('wiz.finish') : t('wiz.next'))}</button>
      </div>
      <p id="wiz-error" class="field__error" role="alert"></p>`;
    host.querySelector('#back').addEventListener('click', () => {
      captureCurrent();
      state.step -= 1;
      draw();
    });
    host.querySelector('#next').addEventListener('click', () => {
      const value = captureCurrent();
      if (!value) {
        host.querySelector('#wiz-error').textContent = t('wiz.error');
        return;
      }
      if (state.step === ex.steps.length - 1) {
        state.done = true;
        // Результат уходит на сервер. Без входа сервер ответит 401: тогда просим войти.
        saveExerciseResult(ex.id, state.answers).catch((error) => {
          toast(error.code === 'unauthenticated' ? t('auth.saveNeedsLogin') : t('auth.genericError'));
        });
      } else {
        state.step += 1;
      }
      draw();
    });
  };

  const captureCurrent = () => {
    const step = ex.steps[state.step];
    const value = step.type === 'text'
      ? host.querySelector('#answer')?.value.trim()
      : host.querySelector('input[name="answer"]:checked')?.value;
    if (value) state.answers[step.id] = value;
    return value || state.answers[step.id] || '';
  };

  const drawSummary = () => {
    host.innerHTML = `
      <h2>${esc(t('wiz.summary'))}</h2>
      <p>${esc(t('wiz.summaryText'))}</p>
      <ul class="list">${ex.steps.map((s) => `<li><strong>${esc(tl(s.question))}</strong><br>${esc(tl(state.answers[s.id]) || t('wiz.empty'))}</li>`).join('')}</ul>
      <p class="muted">${esc(t('wiz.saved'))}</p>
      <div class="actions">
        <button class="btn btn--primary" type="button" id="restart">${esc(t('wiz.again'))}</button>
        <a class="btn" href="/account/results">${esc(t('wiz.results'))}</a>
      </div>`;
    host.querySelector('#restart').addEventListener('click', () => {
      state.step = 0;
      state.answers = {};
      state.done = false;
      draw();
    });
  };

  draw();
}

export function renderArticles() {
  return `${pageHead(t('articles.title'))}
    <ul class="list">${ARTICLES.map((a) => `<li class="card"><h3>${esc(articleTitle(a))}</h3><p class="muted">${esc(t('card.readMinutes', { n: a.readMinutes }))}</p></li>`).join('')}</ul>`;
}

export function renderContacts() {
  return `${pageHead(t('contacts.title'), '', 'page-head--compact')}
    <form id="contact-form" class="form" novalidate>
      <p class="muted">${esc(t('contacts.price', { price: money(SERVICES.find((s) => s.id === 'individual').price) }))}</p>
      ${field({ id: 'name', label: t('contacts.name'), required: true })}
      ${field({ id: 'email', label: t('contacts.email'), type: 'email', required: true, placeholder: 'name@gmail.com' })}
      ${field({ id: 'phone', label: t('contacts.phone'), type: 'tel', required: true, placeholder: t('contacts.phonePlaceholder') })}
      <label class="check"><input type="checkbox" id="consent"> ${esc(t('contacts.consent'))}</label>
      <p id="form-status" role="status"></p>
      <button class="btn btn--primary" type="submit">${esc(t('contacts.submit'))}</button>
    </form>`;
}

export function bindContacts() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const errors = validateContact({ ...data, consent: form.consent.checked });
    form.querySelectorAll('.field__error').forEach((n) => (n.textContent = ''));
    if (Object.keys(errors).length) {
      Object.entries(errors).forEach(([key, msg]) => {
        const input = form.querySelector(`#${key}`);
        if (input) input.setAttribute('aria-invalid', 'true');
        const holder = input?.closest('.field');
        if (holder) holder.insertAdjacentHTML('beforeend', `<p class="field__error">${esc(msg)}</p>`);
      });
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    // Отправляются только контакты, слот и согласие. Свободный текст в форму не выводится и не передаётся.
    const status = document.getElementById('form-status');
    try {
      await sendIntake(buildIntakePayload({
        name: data.name, phone: data.phone, email: data.email, channel: 'email', consent: true, language: getLang(),
      }));
      status.textContent = t('contacts.sent');
      form.reset();
    } catch {
      status.textContent = t('contacts.sendFailed');
    }
  });
}

// Экстренная помощь: номера по странам и ссылка на список линий помощи. Сайт сам помощь не оказывает.
export function renderHelp() {
  const rows = [1, 2, 3, 4, 5].map((n) => `<li>${esc(t(`help.row${n}`))}</li>`).join('');
  return `${pageHead(t('help.title'), t('help.lead'))}
    <section class="section">
      <ul class="help-list">${rows}</ul>
      <section class="section" data-reveal><h2>${esc(t('help.whenTitle'))}</h2>
        <ul class="help-list">
          <li>${esc(t('help.when1'))}</li>
          <li>${esc(t('help.when2'))}</li>
          <li>${esc(t('help.when3'))}</li>
        </ul>
        <p class="notice"><strong>${esc(t('help.whenUrgent'))}</strong></p>
      </section>
      <p>${esc(t('help.general'))} <a href="https://findahelpline.com" rel="noopener">findahelpline.com</a></p>
    </section>`;
}

// Новости дня: топ-5 за сутки из data/news.json (обновляет scripts/update-news.mjs). Заголовки чужие, поэтому экранируем всё.
export function renderNews() {
  return `${pageHead(t('news.title'), t('news.lead'))}
    <section class="section">
      <p class="muted" id="news-meta" role="status">${esc(t('news.loading'))}</p>
      <ol class="news-list" id="news-list"></ol>
      <p class="muted">${esc(t('news.note'))}</p>
    </section>`;
}

export async function bindNews() {
  const meta = document.getElementById('news-meta');
  const list = document.getElementById('news-list');
  if (!meta || !list) return;
  try {
    const response = await fetch('data/news.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const valid = (data.items || []).filter((item) => typeof item.link === 'string' && /^https:\/\//.test(item.link));
    const items = pickForLang(valid, getLang());
    if (!items.length) {
      meta.textContent = t('news.empty');
      return;
    }
    const when = new Date(data.generatedAt);
    meta.textContent = `${t('news.updated')}: ${Number.isNaN(when.getTime()) ? '—' : when.toLocaleString(document.documentElement.lang || undefined)}`;
    list.innerHTML = items.map((item) => `<li class="news-item">
      <a href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a>
      <span class="muted">${esc(item.source || '')}${item.published ? ` · ${esc(new Date(item.published).toLocaleString(document.documentElement.lang || undefined))}` : ''}</span>
    </li>`).join('');
  } catch (error) {
    console.warn('Новости не загружены:', error);
    meta.textContent = t('news.error');
  }
}

// Восстановление пароля: запрос письма и установка нового пароля по ссылке из письма.
// Токен приходит во фрагменте (/reset/<токен>), в запросы к серверу попадает только в теле POST.
export function renderResetRequest() {
  return `${pageHead(t('reset.title'), t('reset.lead'))}
    <form id="reset-request-form" class="form" novalidate>
      ${field({ id: 'email', label: t('reset.email'), type: 'email', required: true })}
      <p id="reset-status" role="status"></p>
      <button class="btn btn--primary" type="submit">${esc(t('reset.send'))}</button>
    </form>`;
}

export function bindResetRequest() {
  const form = document.getElementById('reset-request-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('reset-status');
    const email = form.querySelector('#email').value.trim();
    try {
      await requestPasswordReset(email);
    } catch {
      // Ответ одинаковый независимо от результата, поэтому сетевую ошибку показываем так же.
    }
    status.textContent = t('reset.sent');
    form.reset();
  });
}

export function renderResetConfirm(params = {}) {
  return `${pageHead(t('reset.newTitle'), t('reset.newLead'))}
    <form id="reset-confirm-form" class="form" novalidate data-token="${esc(params.token || '')}">
      ${field({ id: 'password', label: t('reset.newPassword'), type: 'password', required: true, hint: t('reset.passwordHint') })}
      <p id="reset-status" role="status"></p>
      <button class="btn btn--primary" type="submit">${esc(t('reset.submit'))}</button>
    </form>`;
}

export function bindResetConfirm(params = {}) {
  const form = document.getElementById('reset-confirm-form');
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('reset-status');
    const password = form.querySelector('#password').value;
    if (password.length < 12) {
      status.textContent = t('reset.passwordHint');
      return;
    }
    try {
      await confirmPasswordReset(params.token || '', password);
      status.textContent = t('reset.done');
      form.reset();
    } catch {
      status.textContent = t('reset.failed');
    }
  });
}

// Отдельная страница со списком направлений; со страницы «О нас» не ссылается.
export function renderDirections() {
  const lang = getLang();
  const b = bioFor(lang);
  const items = b.studies.map((x, i) => `<li><a href="/directions/${DIRECTION_IDS[i]}">${esc(x)}</a></li>`).join('');
  return `${pageHead(b.titles.studies)}<ul class="chips chips--page">${items}</ul>`;
}
