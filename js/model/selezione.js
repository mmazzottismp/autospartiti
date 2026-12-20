import { frac, add, cmp } from './durations.js';

/**
 * Dove comincia ogni evento dentro la sua battuta. Serve perché l'indice di un
 * evento non è un'identità stabile: cambiare la durata di una nota, o fondere
 * due pause, rinumera tutto quello che le sta intorno.
 */
export function posizioni(measure) {
  let inizio = frac(0, 1);
  return measure.events.map((event) => {
    const start = inizio;
    inizio = add(inizio, event.quarters);
    return start;
  });
}

export function indiceAllaPosizione(measure, start) {
  return posizioni(measure).findIndex((p) => cmp(p, start) === 0);
}

/**
 * Applica un comando a tutte le note selezionate, in un solo annulla.
 *
 * Due accorgimenti, e servono entrambi: si lavora **dal fondo verso l'inizio**,
 * perché allungare una nota sposta tutto quello che viene dopo; e ogni evento
 * si ritrova **dalla sua posizione in battiti**, non dall'indice che aveva
 * quando è stato selezionato, perché a quel punto l'indice può già non voler
 * dire più niente.
 */
export function applicaATutte({ score, history, refs, costruisci, label, soloNote = false }) {
  const bersagli = refs
    .map((ref) => {
      const measure = score.measures[ref.measure];
      const event = measure && measure.events[ref.index];
      if (!event) return null;
      return { measure: ref.measure, start: posizioni(measure)[ref.index], event };
    })
    .filter(Boolean)
    .filter((b) => !soloNote || b.event.kind === 'note')
    .sort((a, b) => b.measure - a.measure || cmp(b.start, a.start));

  if (!bersagli.length) return 0;

  const gruppo = bersagli.length > 1;
  if (gruppo) history.beginGroup(label);

  let fatti = 0;
  for (const bersaglio of bersagli) {
    const measure = score.measures[bersaglio.measure];
    if (!measure) continue;
    const index = indiceAllaPosizione(measure, bersaglio.start);
    if (index < 0) continue;

    const event = measure.events[index];
    if (soloNote && event.kind !== 'note') continue;

    history.run(costruisci({ measure: bersaglio.measure, index }, event));
    fatti++;
  }

  if (gruppo) history.endGroup();
  return fatti;
}

/** Le posizioni di una selezione, per ritrovarla dopo che gli indici sono cambiati. */
export function ritrovaSelezione(score, refs, segnaposti) {
  return segnaposti
    .map(({ measure, start }) => {
      const battuta = score.measures[measure];
      if (!battuta) return null;
      const index = indiceAllaPosizione(battuta, start);
      return index < 0 ? null : { measure, index };
    })
    .filter(Boolean);
}
