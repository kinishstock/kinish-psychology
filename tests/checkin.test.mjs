import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../js/checkin.js';
import { t } from '../js/i18n/index.js';

test('полные высокие ответы дают ободряющую подсказку', () => {
  assert.equal(summarize({ energy: 5, calm: 4, sleep: 4 }), t('checkin.high'));
});

test('средние ответы дают нейтральную подсказку', () => {
  assert.equal(summarize({ energy: 3, calm: 3, sleep: 2 }), t('checkin.mid'));
});

test('низкие ответы дают подсказку с номером экстренной помощи', () => {
  assert.equal(summarize({ energy: 1, calm: 2, sleep: 1 }), t('checkin.low'));
});

test('неполные или некорректные ответы не дают подсказку', () => {
  assert.equal(summarize({ energy: 5, calm: 4 }), null);
  assert.equal(summarize({ energy: 5, calm: 4, sleep: 9 }), null);
  assert.equal(summarize({ energy: 5, calm: 4, sleep: 2.5 }), null);
  assert.equal(summarize(undefined), null);
});
