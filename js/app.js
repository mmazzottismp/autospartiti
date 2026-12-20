import { createScore } from './model/score.js';
import { frac } from './model/durations.js';
import { History } from './model/history.js';
import { addNote, toggleTie, setChord, forceAccidental } from './model/commands.js';
import { renderScore, redrawMeasure, attendiFont } from './render/renderer.js';
import { Editor } from './ui/editor.js';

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

  return { score, history };
}

const contenitore = document.getElementById('partitura');
const { score, history } = partituraDiProva();

attendiFont().then(() => {
  const view = renderScore(contenitore, score);

  const editor = new Editor({
    container: contenitore,
    score,
    history,
    view,
    onChange: (cosa) => {
      if (cosa.tipo === 'nota') redrawMeasure(view, score, cosa.measure);
      evidenzia(editor, view);
    }
  }).mount();

  window.autospartiti = { score, history, view, editor };
});

function evidenzia(editor, view) {
  for (const vecchia of view.container.querySelectorAll('.selezionata')) {
    vecchia.classList.remove('selezionata');
  }
  const ref = editor.getSelection();
  if (!ref) return;
  const riquadro = view.boxes.find((b) => b.measure === ref.measure && b.index === ref.index);
  if (riquadro) view.container.dataset.selezione = `${ref.measure}:${ref.index}`;
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
