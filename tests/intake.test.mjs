import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectCrisis, normalizePhone, validateContact, buildContact, extractPoints, voiceLocale } from '../js/assistant-flow.js';

test('номер телефона приводится к виду +цифры', () => {
  assert.equal(normalizePhone('+7 (900) 123-45-67'), '+79001234567');
  assert.equal(normalizePhone('8 900 123 45 67'), '89001234567');
});

test('некорректный номер не принимается', () => {
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone('123'), null);
  assert.equal(normalizePhone('abc123456789'), null);
  assert.equal(normalizePhone('+1234567890123456'), null);
});

test('контакты: нужны номер, почта и согласие', () => {
  assert.deepEqual(Object.keys(validateContact({ phone: '+79001234567', email: 'a@b.test', consent: true })), []);
  assert.ok(validateContact({ phone: '+79001234567', email: '', consent: true }).email);
  assert.ok(validateContact({ phone: '+79001234567', email: 'not-mail', consent: true }).email);
  assert.ok(validateContact({ phone: 'abc', email: 'a@b.test', consent: true }).phone);
  assert.ok(validateContact({ phone: '+79001234567', email: 'a@b.test', consent: false }).consent);
});

test('контакт сохраняет почту и номер в нормализованном виде', () => {
  const c = buildContact({ phone: '+7 900 123 45 67', email: ' Anna@Mail.test ', consent: true });
  assert.equal(c.phone, '+79001234567');
  assert.equal(c.email, 'Anna@Mail.test');
  assert.equal(c.consent, true);
});

test('кризисные фразы распознаются, обычные нет', () => {
  assert.equal(detectCrisis('я хочу покончить с собой'), true);
  assert.equal(detectCrisis('I want to kill myself'), true);
  assert.equal(detectCrisis('хочу записаться на консультацию'), false);
});

test('из текста выделяются мысли и задачи', () => {
  const p = extractPoints('Я очень устала на работе. Нужно поговорить с мужем. Хочу понять, что делать дальше.');
  assert.deepEqual(p.tasks, ['Нужно поговорить с мужем', 'Хочу понять, что делать дальше']);
  assert.deepEqual(p.thoughts, ['Я очень устала на работе']);
});

test('пустой текст не даёт пунктов, список ограничен десятью', () => {
  assert.deepEqual(extractPoints('   '), { thoughts: [], tasks: [] });
  const many = Array.from({ length: 30 }, (_, i) => `Мысль номер ${i} про жизнь`).join('. ');
  const p = extractPoints(many);
  assert.ok(p.thoughts.length + p.tasks.length <= 10);
});

test('язык распознавания речи выбирается по языку сайта', () => {
  assert.equal(voiceLocale('uk'), 'uk-UA');
  assert.equal(voiceLocale('pt'), 'pt-BR');
  assert.equal(voiceLocale('xx'), 'en-US');
});
