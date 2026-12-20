import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createScore, timeInForceAt, clefInForceAt, bpmInForceAt, keyInForceAt, measureCapacity
} from '../js/model/score.js';
import { frac } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import { addNote, setChord, setTimeSignature, forceAccidental } from '../js/model/commands.js';
import { serialize, deserialize, FORMAT_VERSION } from '../js/model/serialize.js';

const q = (n, d = 1) => frac(n, d);

function partituraRicca() {
  const s = createScore({ measures: 3, tonicPc: 2, mode: 'dorico', time: [4, 4], naming: 'en' });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 62, quarters: q(1) }));
  h.run(addNote({ measure: 0, at: q(1), midi: 70, quarters: q(1) }));
  h.run(forceAccidental({ measure: 0, index: 1, alter: -1 }));
  h.run(setChord({ measure: 0, at: q(0), text: 'Rem7' }));
  h.run(setTimeSignature({ at: 1, time: [3, 4] }));
  return s;
}

test('una partitura sopravvive al giro di andata e ritorno', () => {
  const s = partituraRicca();
  assert.deepEqual(deserialize(serialize(s)), s);
});

test('il formato porta scritta la sua versione', () => {
  assert.equal(JSON.parse(serialize(createScore())).formatVersion, FORMAT_VERSION);
});

test('un documento di una versione futura non viene aperto a metà', () => {
  const testo = JSON.stringify({ formatVersion: FORMAT_VERSION + 1, settings: {}, measures: [] });
  assert.throws(() => deserialize(testo), /versione/i);
});

test('un testo che non è una partitura viene rifiutato', () => {
  assert.throws(() => deserialize('non sono json'), /legger/i);
  assert.throws(() => deserialize('{"formatVersion":1}'), /battut/i);
});

test('una partitura salvata monca si apre lo stesso, con i valori di partenza', () => {
  // Un file troncato, o scritto da una versione piu' vecchia, puo' non avere
  // gli attributi della prima battuta: senza di quelli l'app esplodeva.
  const monca = JSON.stringify({
    formatVersion: FORMAT_VERSION,
    settings: {},
    measures: [{ chords: [], events: [] }]
  });
  const s = deserialize(monca);
  assert.deepEqual(timeInForceAt(s, 0), [4, 4]);
  assert.equal(clefInForceAt(s, 0), 'treble');
  assert.equal(bpmInForceAt(s, 0), 90);
  assert.deepEqual(keyInForceAt(s, 0), { tonicPc: 0, mode: 'ionio' });
  assert.deepEqual(measureCapacity(s, 0), { num: 4, den: 1 });
});

test('una partitura salvata con attributi suoi li tiene', () => {
  const s = deserialize(serialize(createScore({ clef: 'bass', time: [3, 4], bpm: 72 })));
  assert.equal(clefInForceAt(s, 0), 'bass');
  assert.deepEqual(timeInForceAt(s, 0), [3, 4]);
  assert.equal(bpmInForceAt(s, 0), 72);
});
