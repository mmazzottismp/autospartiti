import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, keySignatureFor, scalePitchClasses, spellNote, respellWith } from '../js/model/keys.js';

test('l armatura di un modo è quella della sua maggiore di riferimento', () => {
  assert.equal(keySignatureFor(2, 'dorico').vexKey, 'C');     // Re dorico
  assert.equal(keySignatureFor(7, 'misolidio').vexKey, 'C');  // Sol misolidio
  assert.equal(keySignatureFor(5, 'lidio').vexKey, 'C');      // Fa lidio
  assert.equal(keySignatureFor(11, 'locrio').vexKey, 'C');    // Si locrio
  assert.equal(keySignatureFor(0, 'ionio').vexKey, 'C');      // Do ionio
  assert.equal(keySignatureFor(9, 'eolio').fifths, 0);        // La eolio
});

test('ogni modo su ogni tonica resta entro sette alterazioni', () => {
  for (const mode of Object.keys(MODES))
    for (let tonicPc = 0; tonicPc < 12; tonicPc++)
      assert.ok(Math.abs(keySignatureFor(tonicPc, mode).fifths) <= 7,
        `${tonicPc} ${mode}`);
});

test('Re diesis lidio si scrive come Si bemolle, non con nove diesis', () => {
  // La maggiore di riferimento sarebbe La diesis: si usa il suo enarmonico.
  assert.deepEqual(keySignatureFor(3, 'lidio'), { vexKey: 'Bb', fifths: -2 });
});

test('le note del modo sono sette e partono dalla tonica', () => {
  assert.deepEqual(scalePitchClasses(2, 'dorico'), [2, 4, 5, 7, 9, 11, 0]);
  assert.deepEqual(scalePitchClasses(0, 'ionio'), [0, 2, 4, 5, 7, 9, 11]);
});

test('il nome della nota segue la tonalità, non solo l altezza', () => {
  assert.deepEqual(spellNote(66, { tonicPc: 7, mode: 'ionio' }),
    { step: 'F', alter: 1, octave: 4 });   // in Sol: fa diesis
  assert.deepEqual(spellNote(66, { tonicPc: 10, mode: 'ionio' }),
    { step: 'G', alter: -1, octave: 4 });  // in Si bemolle: sol bemolle
});

test('una nota della scala tiene la sua lettera anche se è strana', () => {
  // Fa diesis maggiore ha il mi diesis in armatura: il fa naturale si scrive E#.
  assert.deepEqual(spellNote(65, { tonicPc: 6, mode: 'ionio' }),
    { step: 'E', alter: 1, octave: 4 });
});

test('il do centrale è Do4', () => {
  assert.deepEqual(spellNote(60, { tonicPc: 0, mode: 'ionio' }),
    { step: 'C', alter: 0, octave: 4 });
});

test('forzare un alterazione riscrive la lettera, non solo il simbolo', () => {
  // Il la diesis e il si bemolle sono la stessa altezza: forzare il bemolle
  // deve dare Si bemolle, non La bemolle, che sarebbe un altro suono.
  assert.deepEqual(respellWith(70, -1), { step: 'B', alter: -1, octave: 4 });
  assert.deepEqual(respellWith(70, 1), { step: 'A', alter: 1, octave: 4 });
  assert.deepEqual(respellWith(60, 0), { step: 'C', alter: 0, octave: 4 });
});

test('forzare il diesis sul do dà il si diesis dell ottava sotto', () => {
  // Si diesis 3 e Do 4 sono la stessa altezza: la lettera e l'ottava cambiano insieme.
  assert.deepEqual(respellWith(60, 1), { step: 'B', alter: 1, octave: 3 });
});

test('un alterazione impossibile non inventa una lettera', () => {
  // Il do forzato bemolle sarebbe re doppio bemolle: non si scrive.
  assert.equal(respellWith(60, -1), null);
});

test('il si bemolle forzato resta nella sua ottava', () => {
  assert.deepEqual(respellWith(71, -1), { step: 'C', alter: -1, octave: 5 });
});
