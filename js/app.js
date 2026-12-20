import { createScore } from './model/score.js';
import { frac } from './model/durations.js';
import { History } from './model/history.js';
import { addNote, toggleTie, setChord, forceAccidental } from './model/commands.js';
import { renderScore, redrawMeasure, redrawSelection, applicaZoom, attendiFont } from './render/renderer.js';
import { Editor } from './ui/editor.js';
import { mountToolbar } from './ui/toolbar.js';
import { openStore, autosave } from './store.js';
import { verificaPartitura } from './model/verifica.js';
import { toMusicXML } from './export/musicxml.js';
import { toMidi } from './export/midi.js';
import { shareFile } from './export/share.js';

const q = (n, d = 1) => frac(n, d);

function partituraDiProva() {
  const score = createScore({ measures: 10, tonicPc: 2, mode: 'dorico', time: [4, 4] });
  const history = new History(score);

  history.beginGroup('prova');
  [62, 64, 65, 67].forEach((midi, i) =>
    history.run(addNote({ measure: 0, at: q(i, 2), midi, quarters: q(1, 2) })));
  history.run(addNote({ measure: 0, at: q(2), midi: 69, quarters: q(3, 2) }));

  history.run(addNote({ measure: 1, at: q(0), midi: 71, quarters: q(1) }));
  history.run(addNote({ measure: 1, at: q(1), midi: 70, quarters: q(1) }));
  history.run(forceAccidental({ measure: 1, index: 1, alter: -1 }));
  history.run(addNote({ measure: 1, at: q(2), midi: 74, quarters: q(2) }));
  history.run(toggleTie({ measure: 1, index: 2 }));
  history.run(addNote({ measure: 2, at: q(0), midi: 74, quarters: q(2) }));

  history.run(setChord({ measure: 0, at: q(0), text: 'Rem7' }));
  history.run(setChord({ measure: 1, at: q(0), text: 'Sol' }));
  history.endGroup();

  return score;
}

const contenitore = document.getElementById('partitura');
const avviso = document.getElementById('avviso');

function mostraAvviso(testo) {
  avviso.textContent = testo;
  avviso.hidden = false;
}

/**
 * Dopo ogni modifica si controlla che la partitura regga. Se non regge lo dice
 * subito e con precisione: una battuta che non torna è un difetto che non si
 * vede finché non si guarda il foglio, e intanto il lavoro va avanti sopra una
 * partitura sbagliata.
 */
function controllaPartitura(score, dopo) {
  const guasti = verificaPartitura(score);
  if (!guasti.length) return true;
  mostraAvviso(`Qualcosa non torna dopo "${dopo}": ${guasti[0]}. Annulla e dimmelo.`);
  return false;
}

function apriNegozio() {
  return openStore().catch((errore) => {
    mostraAvviso(`${errore.message} Il salvataggio automatico è spento.`);
    return null;
  });
}

// L'ingrandimento è una comodità di chi guarda, non un dato della partitura:
// sta nel browser, non nel documento, e se non si può salvare non importa.
function zoomRicordato() {
  try {
    return Number(localStorage.getItem('autospartiti.zoom')) || 1;
  } catch {
    return 1;
  }
}

function ricordaZoom(zoom) {
  try {
    localStorage.setItem('autospartiti.zoom', String(zoom));
  } catch {
    // niente spazio o navigazione privata: si riparte da 1 alla prossima apertura
  }
}

function nomeFile(score, estensione) {
  const titolo = (score.settings.title || 'partitura')
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim() || 'partitura';
  return `${titolo}.${estensione}`;
}

Promise.all([attendiFont(), apriNegozio()]).then(async ([, store]) => {
  let score = null;
  if (store) {
    try {
      score = await store.load('corrente');
    } catch (errore) {
      mostraAvviso(errore.message);
    }
  }

  if (!score) score = partituraDiProva();
  const history = new History(score);
  const view = renderScore(contenitore, score);
  applicaZoom(view, zoomRicordato());

  const salva = store
    ? autosave({
      store,
      getScore: () => score,
      getTitle: () => score.settings.title || 'Senza titolo',
      onError: (errore) => mostraAvviso(
        `Non riesco a salvare: ${errore.message} Esporta il lavoro prima di chiudere.`
      )
    })
    : null;

  let barra = null;

  const editor = new Editor({
    container: contenitore,
    score,
    history,
    view,
    onChange: (cosa) => {
      if (cosa.tipo === 'nota') {
        redrawMeasure(view, score, cosa.measure);
        controllaPartitura(score, 'trascinamento');
        if (salva) salva.schedule();
      } else if (cosa.tipo === 'selezione') {
        redrawSelection(view, score);
      }
      if (barra) barra.disegna();
    }
  }).mount();

  editor.onZoom = ricordaZoom;

  async function esporta(formato) {
    if (formato === 'pdf') {
      document.getElementById('titolo-stampa').textContent = score.settings.title || 'Senza titolo';
      window.print();
      return;
    }

    const [contenuto, mime, estensione] = formato === 'midi'
      ? [toMidi(score), 'audio/midi', 'mid']
      : [toMusicXML(score), 'application/vnd.recordare.musicxml+xml', 'musicxml'];

    const esito = await shareFile(contenuto, nomeFile(score, estensione), mime);
    if (!esito.ok) mostraAvviso(esito.reason);
    else avviso.hidden = true;
  }

  barra = mountToolbar({
    barra: document.getElementById('barra'),
    barraNota: document.getElementById('barra-nota'),
    score,
    history,
    editor,
    onChange: (cosa) => {
      redrawMeasure(view, score, editor.getSelection() ? editor.getSelection().measure : 0, {
        shifts: Boolean(cosa.strutturale)
      });
      controllaPartitura(score, cosa.comando || 'la modifica');
      if (salva) salva.schedule();
    },
    onExport: esporta
  });

  window.autospartiti = { score, history, view, editor, store, salva, barra, esporta };
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
