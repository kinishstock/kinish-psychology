import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyOffsite } from '../server/backup.mjs';

// Внешний каталог должен быть на другом устройстве. Тест успеха запускается, только если задан OFFSITE_TEST_DIR
// (каталог на другом диске или образе). Иначе он пропускается: другое устройство в CI не гарантировано.
const OTHER_DEVICE = process.env.OFFSITE_TEST_DIR;

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'kp-offsite-'));
  const dataDir = join(root, 'data');
  mkdirSync(dataDir);
  const file = join(dataDir, 'kinish-test.db.enc');
  writeFileSync(file, Buffer.from('шифротекст-тест'));
  return { root, dataDir, file };
}

test('copyOffsite отказывает, если внешний каталог на том же устройстве', () => {
  const { root, dataDir, file } = setup();
  try {
    const same = join(root, 'same');
    mkdirSync(same);
    assert.throws(() => copyOffsite(file, same, dataDir), /offsite_same_device/);
    assert.deepEqual(readdirSync(same), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('copyOffsite отказывает, если внешнего каталога нет', () => {
  const { root, dataDir, file } = setup();
  try {
    assert.throws(() => copyOffsite(file, join(root, 'missing'), dataDir), /offsite_dir_missing/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('copyOffsite копирует побайтно на другое устройство', { skip: !OTHER_DEVICE && 'задайте OFFSITE_TEST_DIR' }, () => {
  const { root, dataDir, file } = setup();
  try {
    const target = copyOffsite(file, OTHER_DEVICE, dataDir);
    assert.equal(readFileSync(target).equals(readFileSync(file)), true);
    rmSync(target, { force: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
