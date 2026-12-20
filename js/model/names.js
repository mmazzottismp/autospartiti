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

const LETTERA_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const RADICI_SCRITTE = Object.entries(LETTERE)
  .flatMap(([naming, tabella]) => Object.entries(tabella)
    .map(([step, scritto]) => ({ naming, step, scritto })))
  .sort((a, b) => b.scritto.length - a.scritto.length);

const QUALITA_SCRITTE = Object.entries(QUALITA)
  .sort((a, b) => b[1].length - a[1].length);

export function parseChordName(testo) {
  const sigla = String(testo || '').trim();
  if (!sigla) return null;

  for (const { scritto, step } of RADICI_SCRITTE) {
    if (!sigla.startsWith(scritto)) continue;

    let resto = sigla.slice(scritto.length);
    let alter = 0;
    if (resto.startsWith('#')) { alter = 1; resto = resto.slice(1); }
    else if (resto.startsWith('b')) { alter = -1; resto = resto.slice(1); }

    const trovata = QUALITA_SCRITTE.find(([, suffisso]) => suffisso === resto);
    if (!trovata) continue;

    return { rootPc: ((LETTERA_PC[step] + alter) % 12 + 12) % 12, quality: trovata[0] };
  }
  return null;
}
