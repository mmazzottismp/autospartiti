import { cmp, splitIntoNoteValues } from './durations.js';
import { measureCapacity, measureFilled } from './score.js';

/**
 * Il controllo che la partitura regga: ogni battuta deve contenere esattamente
 * quello che la sua metrica permette, e ogni durata deve essere scrivibile.
 *
 * Gira dopo ogni modifica. Costa quanto contare gli eventi, e serve perché una
 * battuta che non torna è il difetto peggiore che ci sia: non si vede finché
 * non si guarda il foglio, e intanto il lavoro va avanti sopra una partitura
 * sbagliata.
 */
export function verificaPartitura(score) {
  const guasti = [];

  score.measures.forEach((measure, i) => {
    const piena = measureFilled(measure);
    const capace = measureCapacity(score, i);

    if (cmp(piena, capace) !== 0) {
      guasti.push(
        `la battuta ${i + 1} contiene ${piena.num}/${piena.den} quarti invece di ${capace.num}/${capace.den}`
      );
    }

    for (const event of measure.events) {
      if (event.quarters.num <= 0) {
        guasti.push(`la battuta ${i + 1} ha un evento di durata nulla`);
        continue;
      }
      try {
        splitIntoNoteValues(event.quarters);
      } catch {
        guasti.push(
          `la battuta ${i + 1} ha una durata che non si può scrivere (${event.quarters.num}/${event.quarters.den} di quarto)`
        );
      }
    }
  });

  return guasti;
}
