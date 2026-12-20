import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
import { layoutSystems, invalidate } from '../js/render/systems.js';

test('le battute si distribuiscono sui sistemi', () => {
  const s = createScore({ measures: 10 });
  const sistemi = layoutSystems(s, { width: 1000, measuresPerSystem: 4 });
  assert.equal(sistemi.length, 3);
  assert.deepEqual(sistemi[0], { from: 0, to: 3, height: sistemi[0].height });
  assert.deepEqual(sistemi[2], { from: 8, to: 9, height: sistemi[0].height });
});

test('su uno schermo stretto ci stanno meno battute per riga', () => {
  const s = createScore({ measures: 10 });
  const strette = layoutSystems(s, { width: 320, measuresPerSystem: 4 });
  const larghe = layoutSystems(s, { width: 1400, measuresPerSystem: 4 });
  assert.ok(strette.length > larghe.length);
});

test('una partitura di una battuta sola fa un sistema solo', () => {
  const sistemi = layoutSystems(createScore({ measures: 1 }), { width: 1000 });
  assert.deepEqual(sistemi.map((s) => [s.from, s.to]), [[0, 0]]);
});

test('una modifica tocca un sistema solo', () => {
  const sistemi = layoutSystems(createScore({ measures: 10 }), { width: 1000, measuresPerSystem: 4 });
  assert.deepEqual(invalidate(sistemi, 5), [1]);
  assert.deepEqual(invalidate(sistemi, 0), [0]);
  assert.deepEqual(invalidate(sistemi, 9), [2]);
});

test('inserire una battuta invalida da lì in poi', () => {
  const sistemi = layoutSystems(createScore({ measures: 10 }), { width: 1000, measuresPerSystem: 4 });
  assert.deepEqual(invalidate(sistemi, 5, { shifts: true }), [1, 2]);
  assert.deepEqual(invalidate(sistemi, 0, { shifts: true }), [0, 1, 2]);
});

test('una battuta fuori dai sistemi non invalida niente', () => {
  const sistemi = layoutSystems(createScore({ measures: 4 }), { width: 1000, measuresPerSystem: 4 });
  assert.deepEqual(invalidate(sistemi, 99), []);
});
