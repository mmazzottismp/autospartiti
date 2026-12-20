import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  frac, add, sub, cmp, splitIntoNoteValues, quartersOf, fillWithRests
} from '../js/model/durations.js';

test('le frazioni si riducono sempre', () => {
  assert.deepEqual(frac(4, 2), { num: 2, den: 1 });
  assert.deepEqual(add(frac(1, 2), frac(1, 2)), { num: 1, den: 1 });
  assert.deepEqual(sub(frac(4, 1), frac(1, 4)), { num: 15, den: 4 });
  assert.equal(cmp(frac(1, 3), frac(1, 2)), -1);
});

test('una durata non esprimibile diventa valori legati', () => {
  assert.deepEqual(splitIntoNoteValues(frac(5, 4)),
    [{ value: 'q', dots: 0 }, { value: '16', dots: 0 }]);
});

test('il punto vale un valore e mezzo', () => {
  assert.deepEqual(splitIntoNoteValues(frac(3, 2)),
    [{ value: 'q', dots: 1 }]);
});

test('ogni valore torna indietro uguale', () => {
  for (const value of ['w', 'h', 'q', '8', '16', '32'])
    for (const dots of [0, 1])
      assert.deepEqual(splitIntoNoteValues(quartersOf({ value, dots })),
        [{ value, dots }], `${value} con ${dots} punti`);
});

test('una durata di zero non produce niente', () => {
  assert.deepEqual(splitIntoNoteValues(frac(0, 1)), []);
  assert.deepEqual(fillWithRests(frac(0, 1)), []);
});

test('le pause riempiono esattamente lo spazio chiesto', () => {
  const pause = fillWithRests(frac(7, 2));
  assert.ok(pause.every((p) => p.kind === 'rest'));
  assert.deepEqual(pause.reduce((t, p) => add(t, p.quarters), frac(0, 1)), frac(7, 2));
});
