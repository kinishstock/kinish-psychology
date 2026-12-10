import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGAL_CONFIG } from '../js/legal-config.js';
import { LEGAL_DRAFTS, LEGAL_LANGS, LEGAL_DOCS, LEGAL_VERSION, fillTokens, tokensIn } from '../js/legal-content.js';

const KNOWN = new Set(Object.keys(LEGAL_CONFIG).flatMap((k) => (typeof LEGAL_CONFIG[k] === 'object' && LEGAL_CONFIG[k] ? Object.keys(LEGAL_CONFIG[k]).map((s) => `${k}.${s}`) : [k])));
const allText = (draft) => JSON.stringify(draft);

test('для каждого из семи языков есть проекты всех четырёх документов', () => {
  assert.deepEqual(LEGAL_LANGS, ['uk', 'ru', 'en', 'fr', 'es', 'pt', 'zh']);
  for (const lang of LEGAL_LANGS) {
    for (const doc of LEGAL_DOCS) {
      const draft = LEGAL_DRAFTS[lang][doc];
      assert.ok(draft.title.length > 5, `${lang}/${doc} title`);
      assert.ok(draft.sections.length >= 3, `${lang}/${doc} sections`);
      for (const section of draft.sections) assert.ok(section.paragraphs.length > 0, `${lang}/${doc}/${section.heading}`);
    }
  }
});

test('структура разделов одинакова во всех языках', () => {
  for (const doc of LEGAL_DOCS) {
    const counts = LEGAL_LANGS.map((lang) => LEGAL_DRAFTS[lang][doc].sections.length);
    assert.ok(counts.every((n) => n === counts[0]), `${doc}: ${counts}`);
  }
});

test('все метки {token} указывают на известные поля конфигурации', () => {
  for (const lang of LEGAL_LANGS) {
    for (const doc of LEGAL_DOCS) {
      for (const section of LEGAL_DRAFTS[lang][doc].sections) {
        for (const text of [section.heading, ...section.paragraphs]) {
          for (const token of tokensIn(text)) assert.ok(KNOWN.has(token), `${lang}/${doc}: ${token}`);
        }
      }
    }
  }
});

test('по умолчанию сведения оператора не заполнены: вместо них метки [FILL IN]', () => {
  const text = fillTokens('Оператор: {operatorName}, {retention.requests}');
  assert.equal(text, 'Оператор: [FILL IN: operatorName], [FILL IN: retention.requests]');
  for (const [key, value] of Object.entries(LEGAL_CONFIG)) {
    if (typeof value === 'object' && value) for (const v of Object.values(value)) assert.equal(v, null, key);
    else if (key === 'cancelWindow') assert.equal(value, 10, key); // решение владельца: 10 минут после начала
    else assert.equal(value, null, key);
  }
});

test('заполненная конфигурация подставляется в текст', () => {
  const config = { ...LEGAL_CONFIG, operatorName: 'Тестовое Название' };
  assert.equal(fillTokens('Оператор: {operatorName}', config), 'Оператор: Тестовое Название');
});

test('в проектах нет выдуманных адресов, заглушек и упоминаний платёжных систем', () => {
  for (const lang of LEGAL_LANGS) for (const doc of LEGAL_DOCS) {
    const text = allText(LEGAL_DRAFTS[lang][doc]);
    assert.equal(/@[a-z0-9-]+\.[a-z]/i.test(text), false, `${lang}/${doc} email`);
    assert.equal(/заглушк|placeholder|заглушка|stub|marcador|provisório|provisoire|Stripe/i.test(text), false, `${lang}/${doc}`);
  }
});

test('проекты не заявляют квалификацию и лицензии', () => {
  for (const lang of LEGAL_LANGS) for (const doc of LEGAL_DOCS) {
    const text = allText(LEGAL_DRAFTS[lang][doc]);
    assert.equal(/диплом|лиценз|licen[cs]e|diploma|diplôme|licencia|licença|执照|diploma/i.test(text), false, `${lang}/${doc}`);
  }
});

test('версия текста: клиент по умолчанию отправляет LEGAL_VERSION', async () => {
  const { buildIntakePayload } = await import('../js/intake-client.js');
  assert.equal(LEGAL_VERSION, 'draft-2');
  assert.equal(buildIntakePayload({ language: 'ru' }).textVersion, LEGAL_VERSION);
});
