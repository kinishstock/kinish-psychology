import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deleteConfirmReady } from '../admin/admin.js';

test('удаление разрешается только при точной строке DELETE', () => {
  assert.equal(deleteConfirmReady('DELETE'), true);
  for (const bad of ['', 'delete', ' DELETE', 'DELETE ', 'DELET']) {
    assert.equal(deleteConfirmReady(bad), false, JSON.stringify(bad));
  }
});

test('админка не использует window.prompt и alert/confirm для удаления', () => {
  const source = readFileSync(new URL('../admin/admin.js', import.meta.url), 'utf8');
  assert.equal(/window\.prompt|\bprompt\(|\bconfirm\(|\balert\(/.test(source), false);
});

test('таблицы админки получают data-label для карточного вида на телефоне', () => {
  const css = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
  assert.match(css, /td::before \{ content: attr\(data-label\)/);
  assert.match(css, /<dialog id="confirm-dialog"/);
});
