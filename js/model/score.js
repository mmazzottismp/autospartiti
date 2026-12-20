import { frac, add, fillWithRests } from './durations.js';

const PREDEFINITI = {
  measures: 16,
  clef: 'treble',
  tonicPc: 0,
  mode: 'ionio',
  time: [4, 4],
  bpm: 90,
  naming: 'it',
  grid: '8',
  pickup: null
};

export function quartersPerMeasure([numeratore, denominatore]) {
  return frac(numeratore * 4, denominatore);
}

export function createScore(opzioni = {}) {
  const o = { ...PREDEFINITI, ...opzioni };
  const score = {
    settings: { naming: o.naming, grid: o.grid, title: o.title || '' },
    measures: []
  };

  for (let i = 0; i < o.measures; i++) {
    const battuta = { chords: [], events: [] };
    if (i === 0) {
      battuta.attributes = {
        clef: o.clef,
        time: o.time,
        bpm: o.bpm,
        key: { tonicPc: o.tonicPc, mode: o.mode }
      };
      if (o.pickup) battuta.pickup = frac(o.pickup.num, o.pickup.den);
    }
    score.measures.push(battuta);
  }

  score.measures.forEach((battuta, i) => {
    battuta.events = fillWithRests(measureCapacity(score, i));
  });

  return score;
}

function risolvi(score, measureIndex, chiave) {
  for (let i = Math.min(measureIndex, score.measures.length - 1); i >= 0; i--) {
    const attributi = score.measures[i].attributes;
    if (attributi && attributi[chiave] !== undefined) return attributi[chiave];
  }
  return undefined;
}

export function timeInForceAt(score, measureIndex) {
  return risolvi(score, measureIndex, 'time');
}

export function clefInForceAt(score, measureIndex) {
  return risolvi(score, measureIndex, 'clef');
}

export function bpmInForceAt(score, measureIndex) {
  return risolvi(score, measureIndex, 'bpm');
}

export function keyInForceAt(score, measureIndex) {
  return risolvi(score, measureIndex, 'key');
}

export function measureCapacity(score, measureIndex) {
  const battuta = score.measures[measureIndex];
  if (battuta && battuta.pickup) return frac(battuta.pickup.num, battuta.pickup.den);
  return quartersPerMeasure(timeInForceAt(score, measureIndex));
}

export function measureFilled(measure) {
  return measure.events.reduce((totale, e) => add(totale, e.quarters), frac(0, 1));
}
