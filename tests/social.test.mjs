import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleSocialLinks } from '../js/social.js';

test('пустые адреса не показываются', () => {
  assert.deepEqual(visibleSocialLinks([{ id: 'a', label: 'A', url: '' }]), []);
});

test('показываются только https-адреса', () => {
  const list = [
    { id: 'a', label: 'A', url: 'https://instagram.com/demo' },
    { id: 'b', label: 'B', url: 'javascript:alert(1)' },
    { id: 'c', label: 'C', url: 'http://example.com' },
  ];
  assert.deepEqual(visibleSocialLinks(list).map((x) => x.id), ['a']);
});
