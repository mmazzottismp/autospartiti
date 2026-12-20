import { createScore } from './model/score.js';
import { frac } from './model/durations.js';
import { History } from './model/history.js';
import { addNote, toggleTie, setChord, forceAccidental } from './model/commands.js';
import { renderScore, redrawMeasure, attendiFont } from './render/renderer.js';
import { Editor } from './ui/editor.js';
import { openStore, autosave } from './store.js';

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

function apriNegozio() {
  return openStore().catch((errore) => {
    mostraAvviso(`${errore.message} Il salvataggio automatico è spento.`);
    return null;
  });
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

  const editor = new Editor({
    container: contenitore,
    score,
    history,
    view,
    onChange: (cosa) => {
      if (cosa.tipo === 'nota') {
        redrawMeasure(view, score, cosa.measure);
        if (salva) salva.schedule();
      }
    }
  }).mount();

  window.autospartiti = { score, history, view, editor, store, salva };
});


if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
