import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSlots } from '../js/booking.js';

// TODAY = четверг 15 октября 2026. Дни 16–20 окт: пятница, суббота, воскресенье (выходной), понедельник, вторник.
const FROM = new Date('2026-10-15T12:00:00');

test('слоты строятся на ближайшие рабочие дни: 4 дня по 5 часов', () => {
  assert.equal(buildSlots(FROM, 5).length, 20);
});

test('воскресенье выходной: слотов в этот день нет', () => {
  const sundays = buildSlots(FROM, 5).filter((s) => new Date(s.id).getDay() === 0);
  assert.equal(sundays.length, 0);
});

test('у каждого слота уникальный id и подпись', () => {
  const slots = buildSlots(FROM, 5);
  assert.equal(new Set(slots.map((s) => s.id)).size, slots.length);
  assert.ok(slots.every((s) => s.label.length > 0));
});
