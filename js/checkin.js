// Быстрая самопроверка состояния. Не диагноз, ничего не сохраняет и никуда не отправляет.
import { t } from './i18n/index.js';

export const CHECKIN_ITEMS = [
  { id: 'energy', key: 'checkin.q.energy' },
  { id: 'calm', key: 'checkin.q.calm' },
  { id: 'sleep', key: 'checkin.q.sleep' },
];

const isScore = (v) => Number.isInteger(v) && v >= 1 && v <= 5;

// Возвращает текст-подсказку или null, если ответы неполные.
export function summarize(values) {
  const scores = CHECKIN_ITEMS.map((item) => values?.[item.id]);
  if (!scores.every(isScore)) return null;
  const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
  if (avg >= 4) return t('checkin.high');
  if (avg >= 2.5) return t('checkin.mid');
  return t('checkin.low');
}

export function checkinHtml() {
  const questions = CHECKIN_ITEMS.map((item) => `
    <fieldset class="checkin__item">
      <legend>${t(item.key)}</legend>
      <div class="checkin__scale">
        ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${item.id}" value="${n}"><span>${n}</span></label>`).join('')}
      </div>
    </fieldset>`).join('');
  return `<form id="checkin-form" class="checkin">
    ${questions}
    <button class="btn btn--small" type="submit">${t('checkin.submit')}</button>
    <p id="checkin-result" class="checkin__result" role="status" aria-live="polite"></p>
  </form>`;
}

export function bindCheckin(root = document) {
  const form = root.querySelector('#checkin-form');
  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = Object.fromEntries(CHECKIN_ITEMS.map((item) => {
      const checked = form.querySelector(`input[name="${item.id}"]:checked`);
      return [item.id, checked ? Number(checked.value) : null];
    }));
    const text = summarize(values);
    root.querySelector('#checkin-result').textContent = text ?? t('checkin.incomplete');
  });
}
