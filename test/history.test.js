import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
import { frac } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import { addNote, transposeEvent } from '../js/model/commands.js';

const q = (n, d = 1) => frac(n, d);
const note = (s) => s.measures.flatMap((m) => m.events).filter((e) => e.kind === 'note');

test('annulla e ripeti riportano avanti e indietro', () => {
  const s = createScore({ measures: 2 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }));

  assert.equal(note(s).length, 1);
  h.undo();
  assert.equal(note(s).length, 0);
  h.redo();
  assert.equal(note(s).length, 1);
});

test('senza niente da annullare, annulla non fa danni', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  const prima = JSON.stringify(s);
  assert.equal(h.canUndo(), false);
  h.undo();
  assert.equal(JSON.stringify(s), prima);
});

test('un gruppo si annulla in un colpo solo', () => {
  const s = createScore({ measures: 2 });
  const h = new History(s);

  h.beginGroup('registrazione');
  [60, 62, 64].forEach((midi, i) =>
    h.run(addNote({ measure: 0, at: q(i), midi, quarters: q(1) })));
  h.endGroup();

  assert.equal(note(s).length, 3);
  h.undo();
  assert.equal(note(s).length, 0);
  assert.equal(h.canRedo(), true);
  h.redo();
  assert.equal(note(s).length, 3);
});

test('una nuova modifica cancella il ramo da ripetere', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }));
  h.undo();
  assert.equal(h.canRedo(), true);

  h.run(addNote({ measure: 0, at: q(0), midi: 67, quarters: q(1) }));
  assert.equal(h.canRedo(), false);
  assert.equal(note(s)[0].midi, 67);
});

test('un gruppo vuoto non lascia niente da annullare', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.beginGroup('niente');
  h.endGroup();
  assert.equal(h.canUndo(), false);
});

test('annullare torna indietro un passo per volta', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }));
  h.run(transposeEvent({ measure: 0, index: 0, semitones: 4 }));
  assert.equal(note(s)[0].midi, 64);
  h.undo();
  assert.equal(note(s)[0].midi, 60);
  h.undo();
  assert.equal(note(s).length, 0);
});
