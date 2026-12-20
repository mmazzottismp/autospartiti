const LETTERE = {
  it: { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' },
  en: { C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', A: 'A', B: 'B' }
};

const SIGLE_RADICE = [
  { step: 'C', alter: 0 }, { step: 'D', alter: -1 }, { step: 'D', alter: 0 },
  { step: 'E', alter: -1 }, { step: 'E', alter: 0 }, { step: 'F', alter: 0 },
  { step: 'F', alter: 1 }, { step: 'G', alter: 0 }, { step: 'A', alter: -1 },
  { step: 'A', alter: 0 }, { step: 'B', alter: -1 }, { step: 'B', alter: 0 }
];

const QUALITA = {
  maj: '',
  min: 'm',
  dim: 'dim',
  aug: 'aug',
  dom7: '7',
  min7: 'm7',
  maj7: 'maj7'
};

function alterazione(alter) {
  if (alter > 0) return '#'.repeat(alter);
  if (alter < 0) return 'b'.repeat(-alter);
  return '';
}

export function displayName({ step, alter, octave }, naming = 'it', opzioni = {}) {
  const tabella = LETTERE[naming] || LETTERE.it;
  return tabella[step] + alterazione(alter) + (opzioni.octave ? octave : '');
}

export function chordName(rootPc, quality, naming = 'it') {
  if (!(quality in QUALITA)) throw new Error(`qualità sconosciuta: ${quality}`);
  const radice = SIGLE_RADICE[((rootPc % 12) + 12) % 12];
  return displayName(radice, naming) + QUALITA[quality];
}
