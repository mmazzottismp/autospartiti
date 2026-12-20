import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { assetsFingerprint } from '../tools/list-assets.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

test('il nome della cache segue il contenuto dei file serviti', () => {
  const sw = readFileSync(join(repoRoot, 'sw.js'), 'utf8');
  const dichiarato = sw.match(/const CACHE\s*=\s*'([^']*)'/)[1];
  assert.equal(dichiarato, `autospartiti-${assetsFingerprint(repoRoot)}`);
});
