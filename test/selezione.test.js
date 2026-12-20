import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore, measureCapacity, measureFilled } from '../js/model/score.js';
import { frac, cmp, splitIntoNoteValues } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import { addNote, setDuration, toRest, deleteEvent, transposeEvent } from '../js/model/commands.js';
import { applicaATutte, posizioni } from '../js/model/selezione.js';

const q = (n, d = 1) => frac(n, d);

function quattroCrome() {
  const score = createScore({ measures: 2, time: [4, 4] });
  const history = new History(score);
  [60, 62, 64, 65, 67, 69, 71, 72].forEach((midi, i) =>
    history.run(addNote({ measure: 0, at: q(i, 2), midi, quarters: q(1, 2) })));
  return { score, history };
}

function controlla(score, dove) {
  score.measures.forEach((measure, i) => {
    assert.equal(cmp(measureFilled(measure), measureCapacity(score, i)), 0,
      `${dove}: battuta ${i} non torna`);
    for (const event of measure.events) {
      assert.ok(event.quarters.num > 0, `${dove}: durata nulla`);
      assert.doesNotThrow(() => splitIntoNoteValues(event.quarters), `${dove}: durata non disegnabile`);
    }
  });
}

test('cambiare durata a più note insieme non sfonda la battuta', () => {
  const { score, history } = quattroCrome();
  const refs = [0, 1, 2, 3].map((index) => ({ measure: 0, index }));

  applicaATutte({
    score,
    history,
    refs,
    label: 'durata',
    costruisci: (ref) => setDuration({ ...ref, value: 'q', dots: 0 })
  });

  controlla(score, 'dopo il cambio di durata');
});

test('un solo annulla riporta indietro tutto il gruppo', () => {
  const { score, history } = quattroCrome();
  const prima = JSON.stringify(score);

  applicaATutte({
    score,
    history,
    refs: [0, 1, 2].map((index) => ({ measure: 0, index })),
    label: 'durata',
    costruisci: (ref) => setDuration({ ...ref, value: 'h', dots: 0 })
  });
  history.undo();

  assert.equal(JSON.stringify(score), prima);
});

test('trasformare in pausa più note di seguito non lascia indici appesi', () => {
  const { score, history } = quattroCrome();
  const refs = [0, 1, 2, 3, 4].map((index) => ({ measure: 0, index }));

  applicaATutte({ score, history, refs, label: 'pausa', costruisci: (ref) => toRest(ref) });

  controlla(score, 'dopo le pause');
  const note = score.measures[0].events.filter((e) => e.kind === 'note');
  assert.equal(note.length, 3, 'le tre note non toccate devono restare');
});

test('eliminare più note insieme non cancella quelle sbagliate', () => {
  const { score, history } = quattroCrome();
  const sopravvivono = [60, 64, 67, 71];

  applicaATutte({
    score,
    history,
    refs: [1, 3, 5, 7].map((index) => ({ measure: 0, index })),
    label: 'elimina',
    costruisci: (ref) => deleteEvent(ref)
  });

  controlla(score, 'dopo le eliminazioni');
  const rimaste = score.measures[0].events.filter((e) => e.kind === 'note').map((e) => e.midi);
  assert.deepEqual(rimaste, sopravvivono);
});

test('le pause si saltano quando il comando vale solo per le note', () => {
  const score = createScore({ measures: 1 });
  const history = new History(score);
  history.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }));

  const refs = score.measures[0].events.map((_, index) => ({ measure: 0, index }));
  const fatti = applicaATutte({
    score,
    history,
    refs,
    label: 'diesis',
    soloNote: true,
    costruisci: (ref) => transposeEvent({ ...ref, semitones: 1 })
  });

  assert.equal(fatti, 1);
  assert.equal(score.measures[0].events[0].midi, 61);
});

test('le posizioni degli eventi si contano dall inizio della battuta', () => {
  const { score } = quattroCrome();
  assert.deepEqual(posizioni(score.measures[0])[2], { num: 1, den: 1 });
});
