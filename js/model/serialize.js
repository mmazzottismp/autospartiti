export const FORMAT_VERSION = 1;

export function serialize(score) {
  return JSON.stringify({
    formatVersion: FORMAT_VERSION,
    settings: score.settings,
    measures: score.measures
  });
}

export function deserialize(testo) {
  let dati;
  try {
    dati = JSON.parse(testo);
  } catch {
    throw new Error('Non riesco a leggere il file: non è una partitura di Autospartiti.');
  }

  if (dati.formatVersion > FORMAT_VERSION) {
    throw new Error(
      `Questa partitura è stata scritta con una versione più nuova dell'app (${dati.formatVersion}). Aggiorna Autospartiti e riprova.`
    );
  }

  if (!Array.isArray(dati.measures) || dati.measures.length === 0) {
    throw new Error('La partitura non ha battute: il file è incompleto.');
  }

  return { settings: dati.settings || {}, measures: dati.measures };
}
