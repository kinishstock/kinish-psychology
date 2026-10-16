// Выбор времени для записи. Слоты строятся от демо-даты, в календарь ничего не сохраняется и не отправляется.
import { TODAY } from './data.js';
import { esc } from './ui.js';
import { t, currentLocale } from './i18n/index.js';

const HOURS = [10, 12, 14, 16, 18];

// Возвращает слоты на ближайшие дни. Воскресенье — выходной, в нём слотов нет.
export function buildSlots(from = TODAY, days = 5) {
  const slots = [];
  for (let offset = 1; offset <= days; offset += 1) {
    const day = new Date(from);
    day.setDate(day.getDate() + offset);
    if (day.getDay() === 0) continue;
    for (const hour of HOURS) {
      const at = new Date(day);
      at.setHours(hour, 0, 0, 0);
      const label = at.toLocaleString(currentLocale(), { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      slots.push({ id: at.toISOString(), label });
    }
  }
  return slots;
}

export function slotsHtml() {
  const buttons = buildSlots().map((s) => `<button class="slot" type="button" aria-pressed="false" data-slot="${esc(s.id)}" data-label="${esc(s.label)}">${esc(s.label)}</button>`).join('');
  return `<fieldset class="slots">
      <legend>${esc(t('booking.legend'))}</legend>
      <div class="slots__grid">${buttons}</div>
      <input type="hidden" name="slot" id="slot-value" value="">
      <p class="muted" id="slot-status" role="status"></p>
    </fieldset>`;
}

// Выбор времени: одна кнопка активна, значение пишется в скрытое поле формы.
export function bindSlots(root = document) {
  root.querySelectorAll('.slot').forEach((button) => {
    button.addEventListener('click', () => {
      root.querySelectorAll('.slot').forEach((other) => other.setAttribute('aria-pressed', 'false'));
      button.setAttribute('aria-pressed', 'true');
      root.querySelector('#slot-value').value = button.dataset.slot;
      root.querySelector('#slot-status').textContent = t('booking.selected', { label: button.dataset.label });
    });
  });
}
