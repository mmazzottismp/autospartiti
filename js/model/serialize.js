export const FORMAT_VERSION = 1;

const ATTRIBUTI_DI_PARTENZA = {
  clef: 'treble',
  time: [4, 4],
  bpm: 90,
  key: { tonicPc: 0, mode: 'ionio' }
};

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

  const measures = dati.measures.map((battuta) => ({
    chords: Array.isArray(battuta.chords) ? battuta.chords : [],
    events: Array.isArray(battuta.events) ? battuta.events : [],
    ...(battuta.attributes ? { attributes: battuta.attributes } : {}),
    ...(battuta.pickup ? { pickup: battuta.pickup } : {})
  }));

  // La prima battuta deve dichiarare tutto: è da lì che ogni altra battuta
  // eredita chiave, armatura, metrica e tempo. Un file troncato che non li ha
  // farebbe fallire ogni calcolo a valle con un errore incomprensibile.
  measures[0].attributes = { ...ATTRIBUTI_DI_PARTENZA, ...(measures[0].attributes || {}) };

  return {
    settings: { naming: 'it', grid: '8', title: '', ...(dati.settings || {}) },
    measures
  };
}
