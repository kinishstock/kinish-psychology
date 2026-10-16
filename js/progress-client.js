// Прогресс курсов и результаты упражнений: источник истины — сервер. Браузер держит только кэш для показа.
// Записи уходят на сервер сразу; при ошибке кэш откатывается. Без входа кэш пустой, данных в localStorage нет.
import { currentUser } from './auth-client.js';

let cache = { progress: {}, results: [], access: [], bookings: [] };

export function progressSnapshot() {
  return cache.progress;
}

export function exerciseResults() {
  return cache.results;
}

export function accessGrants() {
  return cache.access;
}

export function clientBookings() {
  return cache.bookings;
}

async function getJson(path) {
  const response = await fetch(path, { credentials: 'same-origin' });
  if (!response.ok) throw Object.assign(new Error(`http_${response.status}`), { status: response.status });
  return response.json();
}

// Загрузка после входа и при старте. Ответ 401 (нет сессии) очищает кэш, это не ошибка.
export async function hydrateProgress() {
  if (!currentUser()) {
    cache = emptyCache();
    return cache;
  }
  const [{ progress }, { access }, exercises, { bookings }] = await Promise.all([
    getJson('/api/me/progress'),
    getJson('/api/me/access'),
    getJson('/api/me/exercises').catch((error) => (error.status === 503 ? { results: [], unavailable: true } : { results: [] })),
    getJson('/api/me/bookings').catch(() => ({ bookings: [] })),
  ]);
  const map = {};
  for (const grant of access) map[grant.productId] = { owned: true, lessons: {} };
  for (const row of progress) {
    const entry = map[row.productId] || { owned: false, lessons: {} };
    map[row.productId] = { ...entry, lessons: { ...entry.lessons, [row.lessonId]: row.done } };
  }
  cache = { progress: map, results: exercises.results, access, bookings, unavailable: Boolean(exercises.unavailable) };
  return cache;
}

function emptyCache() {
  return { progress: {}, results: [], access: [], bookings: [] };
}

export function clearProgress() {
  cache = emptyCache();
}

async function send(method, path, body) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || `http_${response.status}`), { code: data.error || `http_${response.status}` });
  return data;
}

// Отметка урока: сначала локальный кэш (чтобы интерфейс не ждал сеть), при отказе сервера — откат.
export async function setLessonDone(productId, lessonId, done) {
  const before = cache.progress;
  const entry = before[productId] || { owned: false, lessons: {} };
  cache = { ...cache, progress: { ...before, [productId]: { ...entry, lessons: { ...entry.lessons, [lessonId]: done } } } };
  try {
    await send('POST', `/api/me/progress/${encodeURIComponent(productId)}/lessons/${encodeURIComponent(lessonId)}`, { done });
  } catch (error) {
    cache = { ...cache, progress: before };
    throw error;
  }
}

// Результат упражнения сохраняется на сервере зашифрованным. Без ключа на сервере сохранение отключено.
export async function saveExerciseResult(exerciseId, answers) {
  const { id } = await send('POST', `/api/me/exercises/${encodeURIComponent(exerciseId)}`, { answers });
  const row = { id, exerciseId, answers, createdAt: new Date().toISOString() };
  cache = { ...cache, results: [row, ...cache.results] };
  return row;
}

// История покупок — это выданные доступы. Оплата пока не подключена, поэтому суммы не показываем.
export function purchaseRows(titleOf) {
  return cache.access.map((grant) => ({ productId: grant.productId, title: titleOf(grant.productId), date: grant.grantedAt, source: grant.source }));
}
