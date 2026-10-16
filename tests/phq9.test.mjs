import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorePhq9 } from '../js/phq9.js';

test('сумма 9 пунктов и границы полос', () => {
  assert.equal(scorePhq9([0, 0, 0, 0, 0, 0, 0, 0, 0]).total, 0);
  assert.equal(scorePhq9([0, 0, 0, 0, 0, 0, 0, 0, 0]).bandKey, 'tests.band0');
  assert.equal(scorePhq9([1, 1, 1, 1, 1, 0, 0, 0, 0]).bandKey, 'tests.band1');
  assert.equal(scorePhq9([2, 2, 2, 2, 2, 2, 2, 0, 0]).bandKey, 'tests.band2');
  assert.equal(scorePhq9([3, 3, 3, 3, 3, 3, 1, 0, 0]).bandKey, 'tests.band3');
  assert.equal(scorePhq9([3, 3, 3, 3, 3, 3, 3, 3, 0]).bandKey, 'tests.band4');
  assert.equal(scorePhq9([3, 3, 3, 3, 3, 3, 3, 3, 3]).total, 27);
});

test('пункт 9 выше нуля включает срочную помощь', () => {
  assert.equal(scorePhq9([0, 0, 0, 0, 0, 0, 0, 0, 1]).item9, true);
  assert.equal(scorePhq9([3, 3, 3, 3, 3, 3, 3, 3, 0]).item9, false);
});

test('неполные и некорректные ответы не дают результат', () => {
  assert.equal(scorePhq9([0, 0, 0]), null);
  assert.equal(scorePhq9([0, 0, 0, 0, 0, 0, 0, 0, 4]), null);
  assert.equal(scorePhq9([0, 0, 0, 0, 0, 0, 0, 0, 1.5]), null);
  assert.equal(scorePhq9(undefined), null);
});
