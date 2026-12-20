import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createScore, measureCapacity, measureFilled,
  timeInForceAt, clefInForceAt, bpmInForceAt, keyInForceAt
} from '../js/model/score.js';

test('una partitura nuova ha sedici battute piene di pause', () => {
  const s = createScore();
  assert.equal(s.measures.length, 16);
  assert.deepEqual(measureFilled(s.measures[0]), { num: 4, den: 1 });
  assert.ok(s.measures.every((m) => m.events.every((e) => e.kind === 'rest')));
});

test('gli attributi valgono finché non cambiano', () => {
  const s = createScore({ measures: 4 });
  s.measures[2].attributes = { time: [3, 4] };
  assert.deepEqual(timeInForceAt(s, 1), [4, 4]);
  assert.deepEqual(timeInForceAt(s, 3), [3, 4]);
});

test('chiave, tempo e tonalità si risolvono allo stesso modo', () => {
  const s = createScore({ measures: 4, clef: 'bass', bpm: 72, tonicPc: 2, mode: 'dorico' });
  s.measures[2].attributes = { clef: 'treble', bpm: 120, key: { tonicPc: 7, mode: 'ionio' } };
  assert.equal(clefInForceAt(s, 1), 'bass');
  assert.equal(clefInForceAt(s, 2), 'treble');
  assert.equal(bpmInForceAt(s, 1), 72);
  assert.equal(bpmInForceAt(s, 3), 120);
  assert.deepEqual(keyInForceAt(s, 1), { tonicPc: 2, mode: 'dorico' });
  assert.deepEqual(keyInForceAt(s, 3), { tonicPc: 7, mode: 'ionio' });
});

test('la capacità segue la metrica', () => {
  const s = createScore({ time: [6, 8] });
  assert.deepEqual(measureCapacity(s, 0), { num: 3, den: 1 });
  assert.deepEqual(measureFilled(s.measures[0]), { num: 3, den: 1 });
});

test('la battuta in levare ha la capacità che si è dichiarata', () => {
  const s = createScore({ measures: 3, time: [4, 4], pickup: { num: 1, den: 1 } });
  assert.deepEqual(measureCapacity(s, 0), { num: 1, den: 1 });
  assert.deepEqual(measureFilled(s.measures[0]), { num: 1, den: 1 });
  assert.deepEqual(measureCapacity(s, 1), { num: 4, den: 1 });
});

test('il numero di battute iniziali si sceglie', () => {
  assert.equal(createScore({ measures: 4 }).measures.length, 4);
});
