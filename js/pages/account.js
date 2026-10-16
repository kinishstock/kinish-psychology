// Демо-кабинет клиента.
import { COURSES, EXERCISES } from '../data.js';
import { esc, money, formatDate, emptyState, demoBanner, pageHead, progressBar, statCard, field, toast } from '../ui.js';
import { go } from '../router.js';
import { currentUser, updateProfile } from '../auth-client.js';
import { signOut } from './auth.js';
import { courseProgressPercent } from '../demo.js';
import { progressSnapshot, exerciseResults, purchaseRows, setLessonDone, clientBookings } from '../progress-client.js';
import { t, currentLocale } from '../i18n/index.js';
import { courseTitle, courseShort, moduleTitle, lessonTitle, exerciseTitle } from '../i18n/data-text.js';

function ownedCourses() {
  const progress = progressSnapshot();
  return COURSES.filter((c) => progress[c.id]?.owned).map((course) => ({
    course,
    percent: courseProgressPercent(course, progress[course.id]),
  }));
}

function nextLesson() {
  const progress = progressSnapshot();
  for (const { course } of ownedCourses()) {
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        if (!progress[course.id]?.lessons?.[lesson.id]) return { course, lesson };
      }
    }
  }
  return null;
}

export function renderAccountHome() {
  const owned = ownedCourses();
  const next = nextLesson();
  const results = exerciseResults();
  const user = currentUser();
  const name = user?.name || user?.email || t('acc.defaultName');
  return `
    ${pageHead(t('acc.hello', { name: esc(name) }), t('acc.helloLead'))}
    ${demoBanner(t('acc.banner'))}
    <div class="stats">
      ${statCard(t('acc.statCourses'), owned.length)}
      ${statCard(t('acc.statAvg'), owned.length ? Math.round(owned.reduce((s, o) => s + o.percent, 0) / owned.length) + '%' : '—')}
      ${statCard(t('acc.statExercises'), results.length)}
    </div>
    <section class="section"><h2>${t('acc.myCourses')}</h2>
      ${owned.length ? owned.map(({ course, percent }) => `<article class="card">
        <h3><a href="#/account/courses/${esc(course.id)}">${esc(courseTitle(course))}</a></h3>
        ${progressBar(percent, t('acc.progressOf', { title: courseTitle(course) }))}
        <p class="muted">${t('acc.percentDone', { n: Math.round(percent) })}</p>
      </article>`).join('') : emptyState(t('acc.noCourses'), t('acc.noCoursesText'))}
    </section>
    <section class="section"><h2>${t('acc.nextStep')}</h2>
      ${next ? `<p>${t('acc.continue')} <a href="#/account/courses/${esc(next.course.id)}/lessons/${esc(next.lesson.id)}">${esc(lessonTitle(next.lesson))}</a></p>` : `<p>${t('acc.allDone')}</p>`}
      <p><a href="#/exercises">${t('acc.exercisesLink')}</a></p>
    </section>`;
}

export function renderAccountCourses() {
  const owned = ownedCourses();
  return `${pageHead(t('acc.myCourses'))}
    ${owned.length ? owned.map(({ course, percent }) => `<article class="card">
      <h2><a href="#/account/courses/${esc(course.id)}">${esc(courseTitle(course))}</a></h2>
      ${progressBar(percent, courseTitle(course))}
    </article>`).join('') : emptyState(t('acc.coursesEmpty'), t('acc.coursesEmptyText'))}`;
}

export function renderAccountCatalog() {
  const progress = progressSnapshot();
  return `${pageHead(t('acc.catalogTitle'))}
    <div class="grid grid--2">${COURSES.map((c) => `<article class="card">
      <h2><a href="#/courses/${esc(c.id)}">${esc(courseTitle(c))}</a></h2>
      <p>${esc(courseShort(c))}</p>
      <p class="muted">${t('acc.demoPrice', { price: money(c.price) })}${progress[c.id]?.owned ? t('acc.inCabinet') : ''}</p>
    </article>`).join('')}</div>`;
}

export function renderAccountCourse({ id }) {
  const course = COURSES.find((c) => c.id === id);
  const progress = progressSnapshot()[id];
  if (!course || !progress?.owned) {
    return emptyState(t('acc.courseUnavailable'), t('acc.courseUnavailableText')) + `<p><a href="#/account/courses">${t('acc.myCourses')}</a></p>`;
  }
  const percent = courseProgressPercent(course, progress);
  return `
    <nav class="crumbs"><a href="#/account/courses">${t('acc.myCourses')}</a> / ${esc(courseTitle(course))}</nav>
    ${pageHead(courseTitle(course))}
    ${progressBar(percent, t('acc.progressCourse'))}
    <p class="muted">${t('acc.passed', { n: Math.round(percent) })}</p>
    ${course.modules.map((m) => `<section class="card"><h2>${esc(moduleTitle(m))}</h2><ul class="list">
      ${m.lessons.map((l) => `<li>
        <a href="#/account/courses/${esc(id)}/lessons/${esc(l.id)}">${esc(lessonTitle(l))}</a>
        <span class="muted">${t('acc.minutes', { n: l.minutes })}</span>
        <span class="badge ${progress.lessons?.[l.id] ? 'badge--ok' : ''}">${progress.lessons?.[l.id] ? t('acc.badgeDone') : t('acc.badgeNotStarted')}</span>
      </li>`).join('')}
    </ul></section>`).join('')}`;
}

export function renderAccountLesson({ id, lessonId }) {
  const course = COURSES.find((c) => c.id === id);
  const lesson = course?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  if (!course || !lesson) return emptyState(t('acc.lessonNotFound')) + `<p><a href="#/account/courses">${t('acc.myCourses')}</a></p>`;
  const done = Boolean(progressSnapshot()[id]?.lessons?.[lessonId]);
  return `
    <nav class="crumbs"><a href="#/account/courses/${esc(id)}">${esc(courseTitle(course))}</a> / ${esc(lessonTitle(lesson))}</nav>
    ${pageHead(lessonTitle(lesson), t('acc.lessonLead', { n: lesson.minutes }))}
    <div class="card prose"><p>${t('acc.lessonBody')}</p></div>
    <div class="actions">
      <button class="btn ${done ? '' : 'btn--primary'}" id="toggle-lesson" type="button" aria-pressed="${done}">
        ${done ? t('acc.unmark') : t('acc.mark')}
      </button>
    </div>`;
}

export function bindAccountLesson({ id, lessonId }) {
  const button = document.getElementById('toggle-lesson');
  if (!button) return;
  button.addEventListener('click', async () => {
    const done = !progressSnapshot()[id]?.lessons?.[lessonId];
    try {
      await setLessonDone(id, lessonId, done);
      toast(done ? t('acc.toastDone') : t('acc.toastUndone'));
    } catch {
      toast(t('auth.genericError'));
    }
    go(`#/account/courses/${id}`);
  });
}

export function renderAccountProgress() {
  const owned = ownedCourses();
  return `${pageHead(t('acc.progressTitle'))}
    ${owned.length ? owned.map(({ course, percent }) => `<div class="card"><h2>${esc(courseTitle(course))}</h2>${progressBar(percent, courseTitle(course))}<p class="muted">${Math.round(percent)}%</p></div>`).join('') : emptyState(t('acc.progressEmpty'))}`;
}

// Задания на сервере не ведутся: список пуст, пока не появится хранение заданий.
export function renderAccountTasks() {
  return `${pageHead(t('acc.tasksTitle'), t('acc.tasksLead'))}
    ${emptyState(t('acc.noTasks'))}`;
}

export function renderAccountResults() {
  const results = exerciseResults();
  return `${pageHead(t('acc.resultsTitle'), t('acc.resultsLead'))}
    ${results.length
      ? `<ul class="list">${results.map((r) => {
          const ex = EXERCISES.find((e) => e.id === r.exerciseId);
          return `<li class="card"><strong>${esc(ex ? exerciseTitle(ex) : r.exerciseId)}</strong> <span class="muted">${formatDate(r.createdAt)}</span></li>`;
        }).join('')}</ul>`
      : emptyState(t('acc.noResults'), t('acc.noResultsText'))}
    <p><a href="#/exercises">${t('acc.goExercise')}</a></p>`;
}

// Записи приходят с сервера (/api/me/bookings); статус меняет специалист.
export function renderAccountConsultations() {
  const items = clientBookings();
  return `${pageHead(t('acc.consultTitle'), t('acc.consultLead'))}
    ${items.length
      ? `<ul class="list">${items.map((b) => `<li class="card"><strong>${esc(new Date(b.scheduledAt).toLocaleString(currentLocale(), { dateStyle: 'medium', timeStyle: 'short' }))}</strong> · ${esc(t(`acc.bookingStatus.${b.status}`))}</li>`).join('')}</ul>`
      : emptyState(t('acc.noConsult'))}
    <p><a href="#/contacts">${t('acc.bookLink')}</a></p>`;
}

// История покупок: выданные доступы. Оплата пока не подключена, поэтому сумма не показывается.
const purchaseTitle = (productId) => {
  const course = COURSES.find((c) => c.id === productId);
  return course ? courseTitle(course) : productId;
};

export function renderAccountPurchases() {
  const purchases = purchaseRows(purchaseTitle);
  return `${pageHead(t('acc.purchasesTitle'), t('acc.purchasesLead'))}
    ${purchases.length
      ? `<table class="table"><thead><tr><th>${t('acc.thDate')}</th><th>${t('acc.thCourse')}</th><th>${t('acc.thSum')}</th></tr></thead><tbody>${purchases.map((p) => `<tr><td>${formatDate(p.date)}</td><td>${esc(p.title)}</td><td>${p.source === 'free' ? '0' : '—'}</td></tr>`).join('')}</tbody></table>`
      : emptyState(t('acc.noPurchases'), t('acc.noPurchasesText'))}`;
}

export function renderAccountSettings() {
  const user = currentUser();
  return `${pageHead(t('acc.settingsTitle'), t('acc.settingsLead'))}
    <form id="profile-form" class="form" novalidate>
      ${field({ id: 'displayName', label: t('acc.nameLabel'), value: user?.name || '' })}
      <button class="btn btn--primary" type="submit">${t('acc.save')}</button>
    </form>
    <section class="section">
      <button class="btn" id="sign-out" type="button">${t('auth.logout')}</button>
    </section>`;
}

export function bindAccountSettings() {
  const form = document.getElementById('profile-form');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = form.displayName.value.trim();
    if (!name) {
      form.displayName.setAttribute('aria-invalid', 'true');
      form.displayName.closest('.field').insertAdjacentHTML('beforeend', `<p class="field__error">${t('acc.nameRequired')}</p>`);
      return;
    }
    try {
      await updateProfile({ name });
      toast(t('acc.profileSaved'));
    } catch {
      toast(t('auth.genericError'));
    }
  });
  document.getElementById('sign-out')?.addEventListener('click', () => signOut());
}
