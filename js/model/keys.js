export const MODES = {
  ionio: 0,
  dorico: 2,
  frigio: 4,
  lidio: 5,
  misolidio: 7,
  eolio: 9,
  locrio: 11
};

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const MAJOR_BY_FIFTHS = {
  '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F',
  '0': 'C', '1': 'G', '2': 'D', '3': 'A', '4': 'E', '5': 'B', '6': 'F#'
};

const SHARP_SPELLING = [
  ['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0],
  ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]
];

const FLAT_SPELLING = [
  ['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
  ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]
];

function modulo12(n) {
  return ((n % 12) + 12) % 12;
}

function parentMajorPc(tonicPc, mode) {
  if (!(mode in MODES)) throw new Error(`modo sconosciuto: ${mode}`);
  return modulo12(tonicPc - MODES[mode]);
}

export function keySignatureFor(tonicPc, mode) {
  const parent = parentMajorPc(tonicPc, mode);
  let fifths = (parent * 7) % 12;
  if (fifths > 6) fifths -= 12;
  return { vexKey: MAJOR_BY_FIFTHS[String(fifths)], fifths };
}

export function scalePitchClasses(tonicPc, mode) {
  const parent = parentMajorPc(tonicPc, mode);
  const maggiore = MAJOR_STEPS.map((s) => modulo12(parent + s));
  const partenza = maggiore.indexOf(modulo12(tonicPc));
  return maggiore.slice(partenza).concat(maggiore.slice(0, partenza));
}

function scaleSpelling(tonicPc, mode) {
  const parent = parentMajorPc(tonicPc, mode);
  const { vexKey } = keySignatureFor(tonicPc, mode);
  const primaLettera = LETTERS.indexOf(vexKey[0]);
  const per = new Map();

  for (let grado = 0; grado < 7; grado++) {
    const step = LETTERS[(primaLettera + grado) % 7];
    const pc = modulo12(parent + MAJOR_STEPS[grado]);
    let alter = pc - LETTER_PC[step];
    if (alter > 6) alter -= 12;
    if (alter < -6) alter += 12;
    per.set(pc, { step, alter });
  }
  return per;
}

const NATURALI = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };

export function respellWith(midi, alter) {
  const step = NATURALI[modulo12(midi - alter)];
  if (!step) return null;
  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}

export function spellNote(midi, { tonicPc, mode }) {
  const { fifths } = keySignatureFor(tonicPc, mode);
  const pc = modulo12(midi);
  const nellaScala = scaleSpelling(tonicPc, mode).get(pc);

  const { step, alter } = nellaScala || (() => {
    const [s, a] = (fifths >= 0 ? SHARP_SPELLING : FLAT_SPELLING)[pc];
    return { step: s, alter: a };
  })();

  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}
