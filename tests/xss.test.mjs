import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, pageHead, emptyState, field, statCard, demoBanner } from '../js/ui.js';

const PAYLOAD = '<img src=x onerror="alert(1)"><script>alert(2)</script>\'"&';

function hasRawTag(html) {
  return /<(img|script|svg|iframe)\b/i.test(html);
}

test('esc экранирует спецсимволы HTML и кавычки', () => {
  assert.equal(esc(PAYLOAD), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;&#39;&quot;&amp;');
  assert.equal(esc(null), '');
});

test('общие блоки интерфейса не выводят пользовательскую строку как HTML', () => {
  assert.equal(hasRawTag(pageHead(PAYLOAD, PAYLOAD)), false);
  assert.equal(hasRawTag(emptyState(PAYLOAD, PAYLOAD)), false);
  assert.equal(hasRawTag(statCard(PAYLOAD, PAYLOAD, PAYLOAD)), false);
  assert.equal(hasRawTag(demoBanner(PAYLOAD)), false);
});

test('поля формы экранируют значение, подпись и подсказку', () => {
  const html = field({ id: 'name', label: PAYLOAD, value: PAYLOAD, hint: PAYLOAD, error: PAYLOAD, type: 'textarea', placeholder: PAYLOAD });
  assert.equal(hasRawTag(html), false);
  const select = field({ id: 'pick', label: 'x', type: 'select', options: [PAYLOAD], value: '' });
  assert.equal(hasRawTag(select), false);
});

test('значение поля не может закрыть атрибут', () => {
  const html = field({ id: 'name', label: 'x', value: '" autofocus onfocus="alert(3)' });
  assert.match(html, /value="&quot; autofocus onfocus=&quot;alert\(3\)"/);
});
