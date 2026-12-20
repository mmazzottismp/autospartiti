import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { listAssets, extractCacheList } from '../tools/list-assets.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

test('il service worker mette in cache tutti i file serviti', () => {
  const onDisk = listAssets(repoRoot);
  const cached = extractCacheList(readFileSync(join(repoRoot, 'sw.js'), 'utf8'));
  assert.deepEqual(onDisk, cached);
});

test('la radice è in cache, altrimenti aprire l app senza rete non funziona', () => {
  const sw = readFileSync(join(repoRoot, 'sw.js'), 'utf8');
  assert.match(sw, /['"]\.\/['"]/);
});
