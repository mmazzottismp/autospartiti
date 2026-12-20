import { splitIntoNoteValues, quartersOf, frac, add, cmp } from '../model/durations.js';
import { timeInForceAt, clefInForceAt, keyInForceAt } from '../model/score.js';
import { keySignatureFor, spellNote, respellWith } from '../model/keys.js';
import { layoutSystems, invalidate } from './systems.js';

const MARGINE = 10;
const ALTEZZA_RIGO = 40;
const EXTRA_PRIMA_BATTUTA = 90;
const SIMBOLO = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };

let fontPronto = null;

export function attendiFont() {
  if (!fontPronto) fontPronto = document.fonts.ready;
  return fontPronto;
}

function chiaveVex(event, measureIndex, score) {
  const key = keyInForceAt(score, measureIndex);
  const forzata = event.forcedAccidental;
  const scritta = (forzata === undefined ? null : respellWith(event.midi, forzata))
    || spellNote(event.midi, key);
  return `${scritta.step.toLowerCase()}${SIMBOLO[scritta.alter] || ''}/${scritta.octave}`;
}

function costruisciNote(score, measureIndex) {
  const { StaveNote, Dot } = window.VexFlow;
  const measure = score.measures[measureIndex];
  const clef = clefInForceAt(score, measureIndex);
  const pezzi = [];

  let posizione = frac(0, 1);
  measure.events.forEach((event, eventIndex) => {
    const valori = splitIntoNoteValues(event.quarters);
    valori.forEach((valore, i) => {
      const vex = event.kind === 'note'
        ? new StaveNote({ keys: [chiaveVex(event, measureIndex, score)], duration: valore.value, clef })
        : new StaveNote({ keys: ['b/4'], duration: `${valore.value}r` });

      if (valore.dots) Dot.buildAndAttach([vex], { all: true });

      pezzi.push({
        vex,
        eventIndex,
        start: posizione,
        kind: event.kind,
        legaAlProssimo: event.kind === 'note' && (i < valori.length - 1 || Boolean(event.tiedToNext))
      });
      posizione = add(posizione, quartersOf(valore));
    });
  });

  return pezzi;
}

function disegnaBattuta(contesto, score, measureIndex, x, larghezza, primaDelSistema) {
  const { Stave, Voice, Formatter, Accidental, Beam } = window.VexFlow;

  const time = timeInForceAt(score, measureIndex);
  const clef = clefInForceAt(score, measureIndex);
  const { vexKey } = keySignatureFor(...valoriChiave(score, measureIndex));
  const attributi = score.measures[measureIndex].attributes || {};

  const rigo = new Stave(x, ALTEZZA_RIGO, larghezza);
  if (primaDelSistema || attributi.clef) rigo.addClef(clef);
  if (primaDelSistema || attributi.key) rigo.addKeySignature(vexKey);
  if (measureIndex === 0 || attributi.time) rigo.addTimeSignature(`${time[0]}/${time[1]}`);
  rigo.setContext(contesto).draw();

  const pezzi = costruisciNote(score, measureIndex);
  const note = pezzi.map((p) => p.vex);

  const voce = new Voice({ numBeats: time[0], beatValue: time[1] });
  voce.setStrict(false);
  voce.addTickables(note);

  attaccaSigle(score, measureIndex, pezzi);
  Accidental.applyAccidentals([voce], vexKey);
  const travature = Beam.generateBeams(note.filter((n) => !n.isRest()));

  new Formatter().joinVoices([voce]).format([voce], larghezza - 30);
  voce.draw(contesto, rigo);
  travature.forEach((b) => b.setContext(contesto).draw());

  return { rigo, pezzi };
}

function valoriChiave(score, measureIndex) {
  const key = keyInForceAt(score, measureIndex);
  return [key.tonicPc, key.mode];
}

function attaccaSigle(score, measureIndex, pezzi) {
  const { ChordSymbol } = window.VexFlow;
  for (const sigla of score.measures[measureIndex].chords) {
    const bersaglio = pezzi.find((p) => cmp(p.start, sigla.at) >= 0) || pezzi[0];
    if (!bersaglio) continue;
    bersaglio.vex.addModifier(new ChordSymbol().addGlyphOrText(sigla.text), 0);
  }
}

export function renderSystem(container, score, system, { width }) {
  const { Renderer } = window.VexFlow;

  const div = document.createElement('div');
  div.dataset.from = String(system.from);
  div.dataset.to = String(system.to);
  container.appendChild(div);

  const renderer = new Renderer(div, Renderer.Backends.SVG);
  renderer.resize(width, system.height);
  const contesto = renderer.getContext();

  const quante = system.to - system.from + 1;
  const utile = width - MARGINE * 2;
  const larghezzaBase = (utile - EXTRA_PRIMA_BATTUTA) / quante;

  const boxes = [];
  const perLegature = [];
  let x = MARGINE;

  for (let i = system.from; i <= system.to; i++) {
    const primaDelSistema = i === system.from;
    const larghezza = larghezzaBase + (primaDelSistema ? EXTRA_PRIMA_BATTUTA : 0);
    const { pezzi } = disegnaBattuta(contesto, score, i, x, larghezza, primaDelSistema);

    for (const pezzo of pezzi) {
      const riquadro = pezzo.vex.getBoundingBox();
      boxes.push({
        measure: i,
        index: pezzo.eventIndex,
        kind: pezzo.kind,
        x: riquadro.x,
        y: riquadro.y,
        w: riquadro.w,
        h: riquadro.h
      });
      perLegature.push(pezzo);
    }
    x += larghezza;
  }

  disegnaLegature(contesto, perLegature);
  return { svg: div.firstChild, boxes };
}

function disegnaLegature(contesto, pezzi) {
  const { StaveTie } = window.VexFlow;
  pezzi.forEach((pezzo, i) => {
    if (!pezzo.legaAlProssimo) return;
    const prossimo = pezzi[i + 1];
    new StaveTie({ firstNote: pezzo.vex, lastNote: prossimo ? prossimo.vex : null })
      .setContext(contesto)
      .draw();
  });
}

export function renderScore(container, score, { measuresPerSystem = 4 } = {}) {
  const width = container.clientWidth || 800;
  const systems = layoutSystems(score, { width, measuresPerSystem });
  container.textContent = '';

  const boxes = [];
  for (const system of systems) {
    const resa = renderSystem(container, score, system, { width });
    const cima = resa.svg.parentNode.offsetTop;
    for (const riquadro of resa.boxes) boxes.push({ ...riquadro, y: riquadro.y + cima });
  }
  return { systems, boxes };
}

export { invalidate };
