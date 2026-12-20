import { splitIntoNoteValues, quartersOf, frac, add, cmp } from '../model/durations.js';
import { timeInForceAt, clefInForceAt, keyInForceAt, bpmInForceAt } from '../model/score.js';
import { keySignatureFor, spellNote, respellWith } from '../model/keys.js';
import { parseChordName } from '../model/names.js';

export const DIVISIONS = 480;

const MODI = {
  ionio: 'ionian',
  dorico: 'dorian',
  frigio: 'phrygian',
  lidio: 'lydian',
  misolidio: 'mixolydian',
  eolio: 'aeolian',
  locrio: 'locrian'
};

const CHIAVI = {
  treble: { sign: 'G', line: 2 },
  bass: { sign: 'F', line: 4 },
  alto: { sign: 'C', line: 3 },
  tenor: { sign: 'C', line: 4 }
};

const TIPI = { w: 'whole', h: 'half', q: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd' };

const ALTERAZIONI = { '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };

const SPECIE = {
  maj: 'major',
  min: 'minor',
  dim: 'diminished',
  aug: 'augmented',
  dom7: 'dominant',
  min7: 'minor-seventh',
  maj7: 'major-seventh'
};

function esc(testo) {
  return String(testo)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function durataXml(quarters) {
  return Math.round((quarters.num / quarters.den) * DIVISIONS);
}

function attributiXml(score, i) {
  const righe = [];
  const attributi = score.measures[i].attributes || {};
  const primo = i === 0;

  if (primo) righe.push(`<divisions>${DIVISIONS}</divisions>`);

  if (primo || attributi.key) {
    const key = keyInForceAt(score, i);
    const { fifths } = keySignatureFor(key.tonicPc, key.mode);
    righe.push(`<key><fifths>${fifths}</fifths><mode>${MODI[key.mode]}</mode></key>`);
  }

  if (primo || attributi.time) {
    const [battiti, valore] = timeInForceAt(score, i);
    righe.push(`<time><beats>${battiti}</beats><beat-type>${valore}</beat-type></time>`);
  }

  if (primo || attributi.clef) {
    const chiave = CHIAVI[clefInForceAt(score, i)] || CHIAVI.treble;
    righe.push(`<clef>\n          <sign>${chiave.sign}</sign>\n          <line>${chiave.line}</line>\n        </clef>`);
  }

  if (!righe.length) return '';
  return `      <attributes>\n        ${righe.join('\n        ')}\n      </attributes>\n`;
}

function tempoXml(score, i) {
  const attributi = score.measures[i].attributes || {};
  if (i !== 0 && !attributi.bpm) return '';
  const bpm = bpmInForceAt(score, i);
  return `      <direction placement="above">\n`
    + `        <direction-type><metronome><beat-unit>quarter</beat-unit>`
    + `<per-minute>${bpm}</per-minute></metronome></direction-type>\n`
    + `        <sound tempo="${bpm}"/>\n      </direction>\n`;
}

function sigleXml(testo) {
  const letta = parseChordName(testo);
  if (!letta) {
    return `      <direction placement="above">\n`
      + `        <direction-type><words>${esc(testo)}</words></direction-type>\n`
      + `      </direction>\n`;
  }

  const scritta = spellNote(60 + letta.rootPc, { tonicPc: letta.rootPc, mode: 'ionio' });
  const alter = scritta.alter ? `<root-alter>${scritta.alter}</root-alter>` : '';
  return `      <harmony>\n`
    + `        <root><root-step>${scritta.step}</root-step>${alter}</root>\n`
    + `        <kind text="${esc(testo)}">${SPECIE[letta.quality]}</kind>\n`
    + `      </harmony>\n`;
}

function notaXml(event, score, measureIndex, legaturaAperta) {
  const valori = splitIntoNoteValues(event.quarters);
  const pezzi = [];

  valori.forEach((valore, indice) => {
    const ultimo = indice === valori.length - 1;
    const legaDopo = ultimo ? Boolean(event.tiedToNext) : true;
    const legaPrima = indice === 0 ? legaturaAperta : true;
    const righe = [];

    if (event.kind === 'rest') {
      righe.push('<rest/>');
    } else {
      const key = keyInForceAt(score, measureIndex);
      const scritta = (event.forcedAccidental === undefined
        ? null
        : respellWith(event.midi, event.forcedAccidental)) || spellNote(event.midi, key);
      const alter = scritta.alter ? `<alter>${scritta.alter}</alter>` : '';
      righe.push(`<pitch>\n          <step>${scritta.step}</step>\n          ${alter}`
        + `\n          <octave>${scritta.octave}</octave>\n        </pitch>`);
      if (event.forcedAccidental !== undefined) {
        righe.push(`<accidental>${ALTERAZIONI[event.forcedAccidental]}</accidental>`);
      }
    }

    righe.push(`<duration>${durataXml(quartersOf(valore))}</duration>`);
    if (event.kind === 'note') {
      if (legaPrima) righe.push('<tie type="stop"/>');
      if (legaDopo) righe.push('<tie type="start"/>');
    }
    righe.push('<voice>1</voice>');
    righe.push(`<type>${TIPI[valore.value]}</type>`);
    for (let d = 0; d < valore.dots; d++) righe.push('<dot/>');

    if (event.kind === 'note' && (legaPrima || legaDopo)) {
      const dentro = [];
      if (legaPrima) dentro.push('<tied type="stop"/>');
      if (legaDopo) dentro.push('<tied type="start"/>');
      righe.push(`<notations>${dentro.join('')}</notations>`);
    }

    const ordinate = righe.sort(ordineNota);
    pezzi.push(`      <note>\n        ${ordinate.join('\n        ')}\n      </note>\n`);
  });

  return { xml: pezzi.join(''), legaturaAperta: event.kind === 'note' && Boolean(event.tiedToNext) };
}

const ORDINE = ['<rest', '<pitch', '<duration', '<tie ', '<voice', '<type', '<dot', '<accidental', '<notations'];

function ordineNota(a, b) {
  const posizione = (riga) => {
    const i = ORDINE.findIndex((p) => riga.startsWith(p));
    return i < 0 ? ORDINE.length : i;
  };
  return posizione(a) - posizione(b);
}

export function toMusicXML(score, { title } = {}) {
  const titolo = title || score.settings.title || 'Senza titolo';
  const battute = [];
  let legaturaAperta = false;

  score.measures.forEach((measure, i) => {
    let dentro = attributiXml(score, i) + tempoXml(score, i);

    const sigle = [...measure.chords].sort((a, b) => cmp(a.at, b.at));
    let prossimaSigla = 0;
    let posizione = frac(0, 1);

    for (const event of measure.events) {
      while (prossimaSigla < sigle.length && cmp(sigle[prossimaSigla].at, posizione) <= 0) {
        dentro += sigleXml(sigle[prossimaSigla].text);
        prossimaSigla++;
      }
      const resa = notaXml(event, score, i, legaturaAperta);
      dentro += resa.xml;
      legaturaAperta = resa.legaturaAperta;
      posizione = add(posizione, event.quarters);
    }

    while (prossimaSigla < sigle.length) {
      dentro += sigleXml(sigle[prossimaSigla].text);
      prossimaSigla++;
    }

    battute.push(`    <measure number="${i + 1}">\n${dentro}    </measure>`);
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>${esc(titolo)}</work-title></work>
  <identification>
    <encoding><software>Autospartiti</software></encoding>
  </identification>
  <part-list>
    <score-part id="P1"><part-name>Voce</part-name></score-part>
  </part-list>
  <part id="P1">
${battute.join('\n')}
  </part>
</score-partwise>
`;
}
