import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
import { frac } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import { addNote, toggleTie, setBpm } from '../js/model/commands.js';
import { toMidi, TICKS_PER_QUARTER } from '../js/export/midi.js';

const q = (n, d = 1) => frac(n, d);

function eventi(bytes) {
  // legge la traccia saltando l'intestazione, per contare gli eventi di nota
  const fuori = [];
  let i = 22;
  let stato = 0;
  while (i < bytes.length) {
    while (bytes[i] & 0x80) i++;
    i++;
    const primo = bytes[i];
    if (primo === 0xff) {
      const tipo = bytes[i + 1];
      const lunghezza = bytes[i + 2];
      fuori.push({ meta: tipo, dati: [...bytes.slice(i + 3, i + 3 + lunghezza)] });
      i += 3 + lunghezza;
      continue;
    }
    if (primo & 0x80) stato = primo;
    else i--;
    fuori.push({ stato: stato & 0xf0, nota: bytes[i + 1], velocita: bytes[i + 2] });
    i += 3;
  }
  return fuori;
}

test('il file comincia con MThd e contiene una traccia', () => {
  const bytes = toMidi(createScore({ measures: 1 }));
  assert.deepEqual([...bytes.slice(0, 4)], [0x4d, 0x54, 0x68, 0x64]);
  assert.deepEqual([...bytes.slice(14, 18)], [0x4d, 0x54, 0x72, 0x6b]);
  assert.equal(bytes[13], TICKS_PER_QUARTER & 0xff);
});

test('il file finisce con il meta di fine traccia', () => {
  const bytes = toMidi(createScore({ measures: 1 }));
  assert.deepEqual([...bytes.slice(-3)], [0xff, 0x2f, 0x00]);
});

test('il tempo finisce nel meta evento', () => {
  const bytes = toMidi(createScore({ measures: 1, bpm: 120 }));
  const meta = eventi(bytes).find((e) => e.meta === 0x51);
  const microsecondi = (meta.dati[0] << 16) | (meta.dati[1] << 8) | meta.dati[2];
  assert.equal(microsecondi, 500000);
});

test('la metrica finisce nel suo meta evento', () => {
  const bytes = toMidi(createScore({ measures: 1, time: [6, 8] }));
  const meta = eventi(bytes).find((e) => e.meta === 0x58);
  assert.equal(meta.dati[0], 6);
  assert.equal(meta.dati[1], 3);
});

test('ogni nota ha il suo note on e il suo note off', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 60, quarters: q(1) }));
  h.run(addNote({ measure: 0, at: q(1), midi: 64, quarters: q(1) }));

  const note = eventi(toMidi(s)).filter((e) => e.stato === 0x90 || e.stato === 0x80);
  assert.equal(note.filter((e) => e.stato === 0x90 && e.velocita > 0).length, 2);
  assert.equal(note.filter((e) => e.stato === 0x80 || e.velocita === 0).length, 2);
  assert.deepEqual(note.filter((e) => e.stato === 0x90 && e.velocita > 0).map((e) => e.nota), [60, 64]);
});

test('le pause non producono eventi', () => {
  const note = eventi(toMidi(createScore({ measures: 2 }))).filter((e) => e.stato);
  assert.equal(note.length, 0);
});

test('le note legate diventano una nota sola e lunga', () => {
  const s = createScore({ measures: 2 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(3), midi: 60, quarters: q(1) }));
  h.run(toggleTie({ measure: 0, index: 1 }));
  h.run(addNote({ measure: 1, at: q(0), midi: 60, quarters: q(2) }));

  const accesi = eventi(toMidi(s)).filter((e) => e.stato === 0x90 && e.velocita > 0);
  assert.equal(accesi.length, 1);
});

test('un cambio di tempo a metà brano produce un secondo meta', () => {
  const s = createScore({ measures: 3, bpm: 90 });
  new History(s).run(setBpm({ at: 1, bpm: 140 }));
  const tempi = eventi(toMidi(s)).filter((e) => e.meta === 0x51);
  assert.equal(tempi.length, 2);
});
