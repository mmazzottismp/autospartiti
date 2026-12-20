import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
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
