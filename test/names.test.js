import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayName, chordName, parseChordName } from '../js/model/names.js';

test('i nomi si mostrano nelle due notazioni', () => {
  const fad = { step: 'F', alter: 1, octave: 4 };
  assert.equal(displayName(fad, 'it'), 'Fa#');
  assert.equal(displayName(fad, 'en'), 'F#');
});

test('il bemolle si scrive con la b', () => {
  const solb = { step: 'G', alter: -1, octave: 4 };
  assert.equal(displayName(solb, 'it'), 'Solb');
  assert.equal(displayName(solb, 'en'), 'Gb');
});

test('con l ottava il nome la porta in coda', () => {
  const do4 = { step: 'C', alter: 0, octave: 4 };
  assert.equal(displayName(do4, 'it', { octave: true }), 'Do4');
  assert.equal(displayName(do4, 'en', { octave: true }), 'C4');
});

test('le sigle degli accordi seguono la stessa notazione', () => {
  assert.equal(chordName(9, 'min7', 'it'), 'Lam7');
  assert.equal(chordName(9, 'min7', 'en'), 'Am7');
  assert.equal(chordName(0, 'maj', 'it'), 'Do');
  assert.equal(chordName(7, 'dom7', 'en'), 'G7');
  assert.equal(chordName(2, 'dim', 'it'), 'Redim');
});

test('una sigla si rilegge in radice e qualità', () => {
  assert.deepEqual(parseChordName('Lam7'), { rootPc: 9, quality: 'min7' });
  assert.deepEqual(parseChordName('Am7'), { rootPc: 9, quality: 'min7' });
  assert.deepEqual(parseChordName('Do'), { rootPc: 0, quality: 'maj' });
  assert.deepEqual(parseChordName('G7'), { rootPc: 7, quality: 'dom7' });
  assert.deepEqual(parseChordName('Mib'), { rootPc: 3, quality: 'maj' });
  assert.deepEqual(parseChordName('F#m'), { rootPc: 6, quality: 'min' });
});

test('una sigla che non si capisce non viene indovinata', () => {
  assert.equal(parseChordName('boh'), null);
  assert.equal(parseChordName(''), null);
});

test('quello che chordName scrive, parseChordName rilegge', () => {
  for (const naming of ['it', 'en'])
    for (let rootPc = 0; rootPc < 12; rootPc++)
      for (const quality of ['maj', 'min', 'dim', 'aug', 'dom7', 'min7', 'maj7'])
        assert.deepEqual(parseChordName(chordName(rootPc, quality, naming)),
          { rootPc, quality }, `${rootPc} ${quality} ${naming}`);
});
