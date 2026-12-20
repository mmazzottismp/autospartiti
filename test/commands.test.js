import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore, measureFilled, measureCapacity, timeInForceAt } from '../js/model/score.js';
import { frac } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import {
  addNote, deleteEvent, transposeEvent, setDuration, forceAccidental, toggleTie,
  toRest, insertMeasure, deleteMeasure, trimTrailingEmptyMeasures,
  setTimeSignature, setClef, setKey, setBpm, setPickup, setChord, deleteChord
} from '../js/model/commands.js';

const q = (n, d = 1) => frac(n, d);

// Una fabbrica per ogni comando: riceve una partitura e torna il comando da provare.
const tuttiIComandi = [
  () => addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }),
  () => deleteEvent({ measure: 0, index: 0 }),
  () => transposeEvent({ measure: 0, index: 0, semitones: 2 }),
  () => setDuration({ measure: 0, index: 0, value: 'h', dots: 0 }),
  () => forceAccidental({ measure: 0, index: 0, alter: 1 }),
  () => toggleTie({ measure: 0, index: 0 }),
  () => toRest({ measure: 0, index: 0 }),
  () => insertMeasure({ at: 1 }),
  () => deleteMeasure({ at: 1 }),
  () => trimTrailingEmptyMeasures(),
  () => setTimeSignature({ at: 1, time: [3, 4] }),
  () => setClef({ at: 1, clef: 'bass' }),
  () => setKey({ at: 1, tonicPc: 7, mode: 'misolidio' }),
  () => setBpm({ at: 1, bpm: 120 }),
  () => setPickup({ quarters: q(1) }),
  () => setChord({ measure: 0, at: q(0), text: 'Lam7' }),
  () => deleteChord({ measure: 0, index: 0 })
];

function partituraDiProva() {
  const s = createScore({ measures: 4 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 64, quarters: q(1) }));
  h.run(setChord({ measure: 0, at: q(0), text: 'Do' }));
  return s;
}

test('ogni comando annullato riporta il documento identico', () => {
  for (const fabbrica of tuttiIComandi) {
    const s = partituraDiProva();
    const prima = JSON.stringify(s);
    const h = new History(s);
    h.run(fabbrica(s));
    h.undo();
    assert.equal(JSON.stringify(s), prima, fabbrica.toString());
  }
});

test('ogni comando cambia davvero qualcosa', () => {
  for (const fabbrica of tuttiIComandi) {
    const s = partituraDiProva();
    const prima = JSON.stringify(s);
    new History(s).run(fabbrica(s));
    assert.notEqual(JSON.stringify(s), prima, fabbrica.toString());
  }
});

test('ogni comando lascia tutte le battute esattamente piene', () => {
  for (const fabbrica of tuttiIComandi) {
    const s = partituraDiProva();
    new History(s).run(fabbrica(s));
    s.measures.forEach((m, i) =>
      assert.deepEqual(measureFilled(m), measureCapacity(s, i),
        `battuta ${i} dopo ${fabbrica.toString()}`));
  }
});

test('una durata che non entra nella battuta viene troncata, non sfonda', () => {
  const s = createScore({ measures: 1, time: [4, 4] });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(3), midi: 60, quarters: q(4) }));
  assert.deepEqual(measureFilled(s.measures[0]), { num: 4, den: 1 });
  const nota = s.measures[0].events.find((e) => e.kind === 'note');
  assert.deepEqual(nota.quarters, { num: 1, den: 1 });
});

test('cambiare metrica ridistribuisce il contenuto, non lo perde', () => {
  const s = createScore({ measures: 2, time: [4, 4] });
  const h = new History(s);
  [60, 62, 64, 65].forEach((midi, i) =>
    h.run(addNote({ measure: 0, at: q(i), midi, quarters: q(1) })));
  h.run(setTimeSignature({ at: 0, time: [2, 4] }));

  const note = s.measures.flatMap((m) => m.events).filter((e) => e.kind === 'note');
  assert.deepEqual(note.map((n) => n.midi), [60, 62, 64, 65]);
  assert.deepEqual(timeInForceAt(s, 0), [2, 4]);
  s.measures.forEach((m, i) => assert.deepEqual(measureFilled(m), measureCapacity(s, i)));
});

test('una nota che scavalca la stanghetta si spezza e si lega', () => {
  const s = createScore({ measures: 2, time: [4, 4] });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(4) }));
  h.run(setTimeSignature({ at: 0, time: [2, 4] }));

  const note = s.measures.flatMap((m) => m.events).filter((e) => e.kind === 'note');
  assert.equal(note.length, 2);
  assert.equal(note[0].tiedToNext, true);
  assert.equal(note[1].tiedToNext, false);
});

test('l altezza si ferma agli estremi del MIDI', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 125, quarters: q(1) }));
  h.run(transposeEvent({ measure: 0, index: 0, semitones: 12 }));
  assert.equal(s.measures[0].events[0].midi, 127);
  h.run(transposeEvent({ measure: 0, index: 0, semitones: -200 }));
  assert.equal(s.measures[0].events[0].midi, 0);
});

test('le battute vuote in coda si tolgono in un colpo solo', () => {
  const s = createScore({ measures: 16 });
  const h = new History(s);
  h.run(addNote({ measure: 2, at: q(0), midi: 60, quarters: q(1) }));
  h.run(trimTrailingEmptyMeasures());
  assert.equal(s.measures.length, 3);
  h.undo();
  assert.equal(s.measures.length, 16);
});

test('non si cancella l ultima battuta rimasta', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(deleteMeasure({ at: 0 }));
  assert.equal(s.measures.length, 1);
});

test('la prima battuta conserva i suoi attributi se la si cancella', () => {
  const s = createScore({ measures: 3, clef: 'bass', time: [3, 4], bpm: 72 });
  const h = new History(s);
  h.run(deleteMeasure({ at: 0 }));
  assert.equal(clefDi(s), 'bass');
  assert.deepEqual(timeInForceAt(s, 0), [3, 4]);
});

function clefDi(score) {
  return score.measures[0].attributes.clef;
}
