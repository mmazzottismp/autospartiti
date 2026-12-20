import { frac, add, sub, cmp, isZero, quartersOf, fillWithRests } from './durations.js';
import { measureCapacity, timeInForceAt, quartersPerMeasure } from './score.js';

const ZERO = frac(0, 1);
const MIDI_MIN = 0;
const MIDI_MAX = 127;

function segmenti(measure) {
  let inizio = ZERO;
  return measure.events.map((event) => {
    const start = inizio;
    inizio = add(inizio, event.quarters);
    return { start, end: inizio, event };
  });
}

function minore(a, b) {
  return cmp(a, b) <= 0 ? a : b;
}

/**
 * Due pause di seguito vanno fuse: VexFlow disegna la pausa di semibreve al
 * centro della battuta, quindi due pause adiacenti finiscono una sopra l'altra.
 * Quello che resta separato dopo la fusione è separato per forza, perché la
 * somma non si scrive con un valore solo.
 */
function fondiPause(eventi) {
  const fusi = [];
  let pausa = null;

  const chiudi = () => {
    if (!pausa) return;
    fusi.push(...fillWithRests(pausa));
    pausa = null;
  };

  for (const event of eventi) {
    if (event.kind === 'rest') {
      pausa = pausa ? add(pausa, event.quarters) : event.quarters;
      continue;
    }
    chiudi();
    fusi.push(event);
  }
  chiudi();
  return fusi;
}

function ordinaERiempi(pezzi, capacity) {
  pezzi.sort((a, b) => cmp(a.start, b.start));
  const eventi = [];
  let cursore = ZERO;

  for (const pezzo of pezzi) {
    if (cmp(cursore, pezzo.start) < 0) {
      eventi.push(...fillWithRests(sub(pezzo.start, cursore)));
    }
    eventi.push(pezzo.event);
    cursore = pezzo.end;
  }
  if (cmp(cursore, capacity) < 0) eventi.push(...fillWithRests(sub(capacity, cursore)));
  return fondiPause(eventi);
}

function normalizza(score, measureIndex) {
  const measure = score.measures[measureIndex];
  measure.events = ordinaERiempi(segmenti(measure), measureCapacity(score, measureIndex));
}

function scriviIn(score, measureIndex, at, event) {
  const measure = score.measures[measureIndex];
  const capacity = measureCapacity(score, measureIndex);
  const spazio = sub(capacity, at);
  if (cmp(spazio, ZERO) <= 0) return;

  const durata = minore(event.quarters, spazio);
  const fine = add(at, durata);
  const pezzi = [];

  for (const s of segmenti(measure)) {
    if (cmp(s.end, at) <= 0 || cmp(s.start, fine) >= 0) {
      pezzi.push(s);
      continue;
    }
    if (cmp(s.start, at) < 0) {
      pezzi.push({
        start: s.start,
        end: at,
        event: { ...s.event, quarters: sub(at, s.start), tiedToNext: false }
      });
    }
    if (cmp(s.end, fine) > 0) {
      pezzi.push({
        start: fine,
        end: s.end,
        event: { ...s.event, quarters: sub(s.end, fine) }
      });
    }
  }

  pezzi.push({ start: at, end: fine, event: { ...event, quarters: durata } });
  measure.events = ordinaERiempi(pezzi, capacity);
}

function adattaCapacita(score, measureIndex) {
  const measure = score.measures[measureIndex];
  const capacity = measureCapacity(score, measureIndex);
  const pezzi = segmenti(measure)
    .filter((s) => cmp(s.start, capacity) < 0)
    .map((s) => (cmp(s.end, capacity) <= 0
      ? s
      : { start: s.start, end: capacity, event: { ...s.event, quarters: sub(capacity, s.start), tiedToNext: false } }));
  measure.events = ordinaERiempi(pezzi, capacity);
}

function battutaVuota() {
  return { chords: [], events: [] };
}

export function addNote({ measure, at, midi, quarters }) {
  return {
    scope: [measure],
    apply(score) {
      scriviIn(score, measure, at, { kind: 'note', midi, quarters, tiedToNext: false });
    }
  };
}

export function deleteEvent({ measure, index }) {
  return {
    scope: [measure],
    apply(score) {
      const eventi = score.measures[measure].events;
      const vecchio = eventi[index];
      if (!vecchio) return;
      eventi[index] = { kind: 'rest', quarters: vecchio.quarters };
      normalizza(score, measure);
    }
  };
}

export function transposeEvent({ measure, index, semitones }) {
  return {
    scope: [measure],
    apply(score) {
      const event = score.measures[measure].events[index];
      if (!event || event.kind !== 'note') return;
      event.midi = Math.max(MIDI_MIN, Math.min(MIDI_MAX, event.midi + semitones));
      delete event.forcedAccidental;
    }
  };
}

export function setDuration({ measure, index, value, dots = 0 }) {
  return {
    scope: [measure],
    apply(score) {
      const pezzo = segmenti(score.measures[measure])[index];
      if (!pezzo) return;
      scriviIn(score, measure, pezzo.start, { ...pezzo.event, quarters: quartersOf({ value, dots }) });
    }
  };
}

export function forceAccidental({ measure, index, alter }) {
  return {
    scope: [measure],
    apply(score) {
      const event = score.measures[measure].events[index];
      if (!event || event.kind !== 'note') return;
      if (alter === null) delete event.forcedAccidental;
      else event.forcedAccidental = alter;
    }
  };
}

export function toggleTie({ measure, index }) {
  return {
    scope: [measure],
    apply(score) {
      const event = score.measures[measure].events[index];
      if (!event || event.kind !== 'note') return;
      event.tiedToNext = !event.tiedToNext;
    }
  };
}

export function toRest({ measure, index }) {
  return {
    scope: [measure],
    apply(score) {
      const eventi = score.measures[measure].events;
      const vecchio = eventi[index];
      if (!vecchio || vecchio.kind === 'rest') return;
      eventi[index] = { kind: 'rest', quarters: vecchio.quarters };
      normalizza(score, measure);
    }
  };
}

export function insertMeasure({ at }) {
  return {
    scope: 'score',
    apply(score) {
      const nuova = battutaVuota();
      score.measures.splice(at, 0, nuova);
      if (at === 0) {
        nuova.attributes = score.measures[1].attributes;
        delete score.measures[1].attributes;
        if (score.measures[1].pickup) {
          nuova.pickup = score.measures[1].pickup;
          delete score.measures[1].pickup;
        }
      }
      nuova.events = fillWithRests(measureCapacity(score, at));
    }
  };
}

export function deleteMeasure({ at }) {
  return {
    scope: 'score',
    apply(score) {
      if (score.measures.length <= 1) return;
      const tolta = score.measures[at];
      score.measures.splice(at, 1);

      // Gli attributi della battuta tolta valevano da lì in avanti: se non si
      // travasano in quella che ora prende il suo posto, un cambio di metrica
      // sparisce in silenzio e tutte le battute seguenti si ritrovano con un
      // contenuto che non torna più con la loro capacità.
      const erede = score.measures[at] || null;
      if (erede && tolta.attributes) {
        erede.attributes = { ...tolta.attributes, ...(erede.attributes || {}) };
      }
      if (at === 0 && erede && tolta.pickup) erede.pickup = tolta.pickup;
      if (erede) adattaCapacita(score, at);
    }
  };
}

export function trimTrailingEmptyMeasures() {
  return {
    scope: 'score',
    apply(score) {
      while (score.measures.length > 1) {
        const ultima = score.measures[score.measures.length - 1];
        const vuota = ultima.events.every((e) => e.kind === 'rest') && ultima.chords.length === 0;
        if (!vuota) break;
        score.measures.pop();
      }
    }
  };
}

function scriviAttributo(at, chiave, valore) {
  return {
    scope: [at],
    apply(score) {
      const measure = score.measures[at];
      measure.attributes = { ...(measure.attributes || {}), [chiave]: valore };
    }
  };
}

export function setClef({ at, clef }) {
  return scriviAttributo(at, 'clef', clef);
}

export function setBpm({ at, bpm }) {
  return scriviAttributo(at, 'bpm', bpm);
}

export function setKey({ at, tonicPc, mode }) {
  return scriviAttributo(at, 'key', { tonicPc, mode });
}

export function setTimeSignature({ at, time }) {
  return {
    scope: 'score',
    apply(score) {
      const measure = score.measures[at];
      measure.attributes = { ...(measure.attributes || {}), time };
      ridistribuisci(score, at);
    }
  };
}

export function setPickup({ quarters }) {
  return {
    scope: 'score',
    apply(score) {
      if (quarters === null) delete score.measures[0].pickup;
      else score.measures[0].pickup = frac(quarters.num, quarters.den);
      adattaCapacita(score, 0);
    }
  };
}

export function setChord({ measure, at, text }) {
  return {
    scope: [measure],
    apply(score) {
      const chords = score.measures[measure].chords;
      const esistente = chords.findIndex((c) => cmp(c.at, at) === 0);
      if (esistente >= 0) chords[esistente] = { at, text };
      else chords.push({ at, text });
      chords.sort((a, b) => cmp(a.at, b.at));
    }
  };
}

export function deleteChord({ measure, index }) {
  return {
    scope: [measure],
    apply(score) {
      score.measures[measure].chords.splice(index, 1);
    }
  };
}

function capacitaDi(score, indiceAssoluto, time) {
  if (indiceAssoluto === 0 && score.measures[0] && score.measures[0].pickup) {
    return score.measures[0].pickup;
  }
  return quartersPerMeasure(time);
}

function ridistribuisci(score, at) {
  const time = timeInForceAt(score, at);
  const flusso = [];
  const inizioBattuta = [];

  for (let i = at; i < score.measures.length; i++) {
    inizioBattuta.push({ posizione: flusso.length, attributi: i === at ? null : score.measures[i].attributes });
    for (const event of score.measures[i].events) flusso.push({ ...event });
  }

  const nuove = [];
  let corrente = null;
  let riempito = ZERO;
  let capacita = ZERO;
  const mappaInizi = new Map();

  const apriBattuta = () => {
    corrente = battutaVuota();
    nuove.push(corrente);
    riempito = ZERO;
    capacita = capacitaDi(score, at + nuove.length - 1, time);
  };

  apriBattuta();

  for (let indice = 0; indice < flusso.length; indice++) {
    if (!mappaInizi.has(indice)) mappaInizi.set(indice, nuove.length - 1);
    let resto = flusso[indice].quarters;
    let primo = true;

    while (!isZero(resto)) {
      if (cmp(riempito, capacita) >= 0) apriBattuta();
      if (primo && !mappaInizi.has(indice)) mappaInizi.set(indice, nuove.length - 1);

      const spazio = sub(capacita, riempito);
      const fetta = minore(resto, spazio);
      const ultimo = cmp(fetta, resto) === 0;

      corrente.events.push({
        ...flusso[indice],
        quarters: fetta,
        tiedToNext: flusso[indice].kind === 'note'
          ? (ultimo ? Boolean(flusso[indice].tiedToNext) : true)
          : undefined
      });

      riempito = add(riempito, fetta);
      resto = sub(resto, fetta);
      primo = false;
    }
  }

  if (cmp(riempito, capacita) < 0) {
    corrente.events.push(...fillWithRests(sub(capacita, riempito)));
  }

  for (const { posizione, attributi } of inizioBattuta) {
    if (!attributi) continue;
    const nuovoIndice = mappaInizi.get(posizione);
    if (nuovoIndice === undefined) continue;
    nuove[nuovoIndice].attributes = { ...attributi, ...(nuove[nuovoIndice].attributes || {}) };
  }

  nuove[0].attributes = { ...(score.measures[at].attributes || {}), ...(nuove[0].attributes || {}) };
  if (score.measures[at].pickup) nuove[0].pickup = score.measures[at].pickup;

  score.measures.splice(at, score.measures.length - at, ...nuove);

  for (const measure of score.measures) {
    for (const event of measure.events) {
      if (event.kind === 'rest') delete event.tiedToNext;
    }
  }
}
