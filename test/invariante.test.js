import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore, measureCapacity, measureFilled, timeInForceAt } from '../js/model/score.js';
import { frac, add, cmp, splitIntoNoteValues } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import {
  addNote, deleteEvent, transposeEvent, setDuration, forceAccidental, toggleTie,
  toRest, insertMeasure, deleteMeasure, trimTrailingEmptyMeasures,
  setTimeSignature, setClef, setKey, setBpm, setPickup, setChord, deleteChord
} from '../js/model/commands.js';

// Generatore deterministico: un collaudo che fallisce a caso non si ripara.
function dadi(seme) {
  let stato = seme;
  return (massimo) => {
    stato = (stato * 1103515245 + 12345) & 0x7fffffff;
    return stato % massimo;
  };
}

const VALORI = ['w', 'h', 'q', '8', '16'];
const METRICHE = [[2, 4], [3, 4], [4, 4], [6, 8]];

function comandoACaso(score, dado) {
  const measure = dado(score.measures.length);
  const eventi = score.measures[measure].events;
  const index = eventi.length ? dado(eventi.length) : 0;
  const capacita = measureCapacity(score, measure);
  const at = frac(dado(capacita.num * 2), capacita.den * 2);

  switch (dado(14)) {
    case 0: return addNote({ measure, at, midi: 48 + dado(40), quarters: frac(1 + dado(4), 1 + dado(4)) });
    case 1: return deleteEvent({ measure, index });
    case 2: return transposeEvent({ measure, index, semitones: dado(25) - 12 });
    case 3: return setDuration({ measure, index, value: VALORI[dado(VALORI.length)], dots: dado(2) });
    case 4: return forceAccidental({ measure, index, alter: dado(3) - 1 });
    case 5: return toggleTie({ measure, index });
    case 6: return toRest({ measure, index });
    case 7: return insertMeasure({ at: measure });
    case 8: return deleteMeasure({ at: measure });
    case 9: return trimTrailingEmptyMeasures();
    case 10: return setTimeSignature({ at: measure, time: METRICHE[dado(METRICHE.length)] });
    case 11: return setPickup({ quarters: dado(2) ? frac(1 + dado(3), 2) : null });
    case 12: return setChord({ measure, at, text: 'Lam7' });
    default: return dado(2)
      ? setClef({ at: measure, clef: 'bass' })
      : setBpm({ at: measure, bpm: 60 + dado(100) });
  }
}

function controllaInvariante(score, dove) {
  score.measures.forEach((measure, i) => {
    const piena = measureFilled(measure);
    const capace = measureCapacity(score, i);
    assert.equal(cmp(piena, capace), 0,
      `${dove}: battuta ${i} contiene ${piena.num}/${piena.den} quarti invece di ${capace.num}/${capace.den}`);

    for (const event of measure.events) {
      assert.ok(event.quarters.num > 0, `${dove}: battuta ${i} ha un evento di durata nulla`);
      assert.doesNotThrow(() => splitIntoNoteValues(event.quarters),
        `${dove}: battuta ${i} ha una durata non disegnabile (${event.quarters.num}/${event.quarters.den})`);
      if (event.kind === 'note') {
        assert.ok(event.midi >= 0 && event.midi <= 127, `${dove}: altezza fuori scala`);
      }
    }
  });
}

test('mille sequenze di comandi a caso non sfondano mai una battuta', () => {
  for (let seme = 1; seme <= 40; seme++) {
    const dado = dadi(seme);
    const score = createScore({ measures: 3, time: METRICHE[dado(METRICHE.length)] });
    const history = new History(score);

    for (let passo = 0; passo < 25; passo++) {
      history.run(comandoACaso(score, dado));
      controllaInvariante(score, `seme ${seme} passo ${passo}`);
    }

    while (history.canUndo()) {
      history.undo();
      controllaInvariante(score, `seme ${seme} annullando`);
    }
  }
});

test('annullare tutto riporta esattamente alla partitura di partenza', () => {
  for (let seme = 1; seme <= 20; seme++) {
    const dado = dadi(seme);
    const score = createScore({ measures: 3 });
    const partenza = JSON.stringify(score);
    const history = new History(score);

    for (let passo = 0; passo < 15; passo++) history.run(comandoACaso(score, dado));
    while (history.canUndo()) history.undo();

    assert.equal(JSON.stringify(score), partenza, `seme ${seme}`);
  }
});

test('due pause di seguito non restano mai separate senza motivo', () => {
  // Due pause attaccate nella stessa battuta si disegnano una sopra l'altra:
  // vanno fuse in una sola, tranne quando la somma non è scrivibile con un
  // valore solo.
  for (let seme = 1; seme <= 40; seme++) {
    const dado = dadi(seme);
    const score = createScore({ measures: 3 });
    const history = new History(score);

    for (let passo = 0; passo < 25; passo++) {
      history.run(comandoACaso(score, dado));
      score.measures.forEach((measure, i) => {
        measure.events.forEach((event, j) => {
          const prossimo = measure.events[j + 1];
          if (!prossimo || event.kind !== 'rest' || prossimo.kind !== 'rest') return;
          const somma = add(event.quarters, prossimo.quarters);
          if (splitIntoNoteValues(somma).length > 1) return;
          assert.fail(`seme ${seme} passo ${passo}: battuta ${i} ha due pause che si potevano fondere in una (${event.quarters.num}/${event.quarters.den} + ${prossimo.quarters.num}/${prossimo.quarters.den})`);
        });
      });
    }
  }
});
