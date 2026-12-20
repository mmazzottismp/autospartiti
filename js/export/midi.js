import { add, sub, frac, cmp } from '../model/durations.js';
import { measureCapacity, timeInForceAt, bpmInForceAt } from '../model/score.js';

export const TICKS_PER_QUARTER = 480;

const CANALE = 0;
const VELOCITA = 80;

function variabile(valore) {
  const bytes = [valore & 0x7f];
  let resto = valore >> 7;
  while (resto > 0) {
    bytes.unshift((resto & 0x7f) | 0x80);
    resto >>= 7;
  }
  return bytes;
}

function testo(stringa) {
  return [...new TextEncoder().encode(stringa)];
}

function tick(quarters) {
  return Math.round((quarters.num / quarters.den) * TICKS_PER_QUARTER);
}

function raccogliEventi(score) {
  const eventi = [];
  let inizioBattuta = frac(0, 1);
  let apertaDa = null;
  let apertaMidi = null;

  score.measures.forEach((measure, i) => {
    const attributi = measure.attributes || {};
    if (i === 0 || attributi.bpm) {
      eventi.push({ at: inizioBattuta, tipo: 'tempo', bpm: bpmInForceAt(score, i) });
    }
    if (i === 0 || attributi.time) {
      eventi.push({ at: inizioBattuta, tipo: 'metrica', time: timeInForceAt(score, i) });
    }

    let posizione = inizioBattuta;
    for (const event of measure.events) {
      const fine = add(posizione, event.quarters);

      if (event.kind === 'note') {
        const continua = apertaDa !== null && apertaMidi === event.midi;
        if (!continua) {
          if (apertaDa !== null) eventi.push({ at: posizione, tipo: 'off', midi: apertaMidi });
          eventi.push({ at: posizione, tipo: 'on', midi: event.midi });
          apertaMidi = event.midi;
        }
        apertaDa = fine;
        if (!event.tiedToNext) {
          eventi.push({ at: fine, tipo: 'off', midi: event.midi });
          apertaDa = null;
          apertaMidi = null;
        }
      } else if (apertaDa !== null) {
        eventi.push({ at: posizione, tipo: 'off', midi: apertaMidi });
        apertaDa = null;
        apertaMidi = null;
      }

      posizione = fine;
    }

    inizioBattuta = add(inizioBattuta, measureCapacity(score, i));
  });

  if (apertaDa !== null) eventi.push({ at: apertaDa, tipo: 'off', midi: apertaMidi });

  const ordine = { tempo: 0, metrica: 1, off: 2, on: 3 };
  return eventi.sort((a, b) => cmp(a.at, b.at) || ordine[a.tipo] - ordine[b.tipo]);
}

function corpoTraccia(score) {
  const bytes = [];
  let precedente = frac(0, 1);

  const scrivi = (at, dati) => {
    bytes.push(...variabile(tick(sub(at, precedente))));
    bytes.push(...dati);
    precedente = at;
  };

  const titolo = testo(score.settings.title || 'Autospartiti');
  bytes.push(0x00, 0xff, 0x03, ...variabile(titolo.length), ...titolo);

  for (const evento of raccogliEventi(score)) {
    if (evento.tipo === 'tempo') {
      const microsecondi = Math.round(60000000 / evento.bpm);
      scrivi(evento.at, [0xff, 0x51, 0x03,
        (microsecondi >> 16) & 0xff, (microsecondi >> 8) & 0xff, microsecondi & 0xff]);
    } else if (evento.tipo === 'metrica') {
      const [battiti, valore] = evento.time;
      scrivi(evento.at, [0xff, 0x58, 0x04, battiti, Math.log2(valore), 24, 8]);
    } else if (evento.tipo === 'on') {
      scrivi(evento.at, [0x90 | CANALE, evento.midi, VELOCITA]);
    } else {
      scrivi(evento.at, [0x80 | CANALE, evento.midi, 0x40]);
    }
  }

  bytes.push(0x00, 0xff, 0x2f, 0x00);
  return bytes;
}

function lungo(valore) {
  return [(valore >> 24) & 0xff, (valore >> 16) & 0xff, (valore >> 8) & 0xff, valore & 0xff];
}

export function toMidi(score) {
  const traccia = corpoTraccia(score);
  const bytes = [
    0x4d, 0x54, 0x68, 0x64, ...lungo(6), 0x00, 0x00, 0x00, 0x01,
    (TICKS_PER_QUARTER >> 8) & 0xff, TICKS_PER_QUARTER & 0xff,
    0x4d, 0x54, 0x72, 0x6b, ...lungo(traccia.length),
    ...traccia
  ];
  return new Uint8Array(bytes);
}
