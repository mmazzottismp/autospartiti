import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayName, chordName } from '../js/model/names.js';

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
