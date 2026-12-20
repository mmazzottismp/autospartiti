import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitTest } from '../js/render/hittest.js';

const unaNota = [{ measure: 0, index: 0, x: 100, y: 50, w: 8, h: 12 }];

test('il bersaglio è almeno 44 punti anche se il simbolo è piccolo', () => {
  assert.deepEqual(hitTest(112, 60, unaNota), { measure: 0, index: 0 });
  assert.equal(hitTest(200, 60, unaNota), null);
  assert.equal(hitTest(112, 200, unaNota), null);
});

test('il bersaglio si allarga attorno al centro del simbolo', () => {
  // centro (104, 56), bersaglio 44: x da 82 a 126, y da 34 a 78
  assert.ok(hitTest(83, 35, unaNota));
  assert.ok(hitTest(125, 77, unaNota));
  assert.equal(hitTest(81, 56, unaNota), null);
});

test('fra due bersagli sovrapposti vince il più vicino al centro', () => {
  const due = [
    { measure: 0, index: 0, x: 100, y: 50, w: 8, h: 12 },
    { measure: 0, index: 1, x: 120, y: 50, w: 8, h: 12 }
  ];
  assert.deepEqual(hitTest(106, 56, due), { measure: 0, index: 0 });
  assert.deepEqual(hitTest(122, 56, due), { measure: 0, index: 1 });
});

test('un simbolo già grande non viene ristretto', () => {
  const grande = [{ measure: 1, index: 2, x: 0, y: 0, w: 80, h: 80 }];
  assert.deepEqual(hitTest(78, 78, grande), { measure: 1, index: 2 });
});

test('senza riquadri non si colpisce niente', () => {
  assert.equal(hitTest(10, 10, []), null);
});
