import { splitIntoNoteValues, quartersOf, frac, add, cmp } from '../model/durations.js';
import { timeInForceAt, clefInForceAt, keyInForceAt } from '../model/score.js';
import { keySignatureFor, spellNote, respellWith } from '../model/keys.js';
import { layoutSystems, invalidate } from './systems.js';

const MARGINE = 10;
const ALTEZZA_RIGO = 40;
const EXTRA_PRIMA_BATTUTA = 90;
const SIMBOLO = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };
const SELEZIONE = '#1a5fb4';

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

function costruisciNote(score, measureIndex, selezionate) {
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
      if (selezionate && selezionate.has(`${measureIndex}:${eventIndex}`)) {
        vex.setStyle({ fillStyle: SELEZIONE, strokeStyle: SELEZIONE });
      }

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

function disegnaBattuta(contesto, score, measureIndex, x, larghezza, primaDelSistema, selezionate) {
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

  const pezzi = costruisciNote(score, measureIndex, selezionate);
  const note = pezzi.map((p) => p.vex);

  const voce = new Voice({ numBeats: time[0], beatValue: time[1] });
  voce.setStrict(false);
  voce.addTickables(note);

  attaccaSigle(score, measureIndex, pezzi);
  Accidental.applyAccidentals([voce], vexKey);
  const travature = Beam.generateBeams(note.filter((n) => !n.isRest()));

  // La larghezza da dare al formattatore è quella che resta DOPO chiave,
  // armatura e metrica, non quella della battuta: passando la seconda, nella
  // prima battuta di ogni sistema le ultime note finivano oltre la stanghetta,
  // sopra quelle della battuta seguente.
  const utile = rigo.getNoteEndX() - rigo.getNoteStartX();
  new Formatter().joinVoices([voce]).format([voce], Math.max(40, utile - 12));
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

export function renderSystem(container, score, system, { width, selezionate }) {
  const { Renderer } = window.VexFlow;

  const div = document.createElement('div');
  div.dataset.from = String(system.from);
  div.dataset.to = String(system.to);
  container.appendChild(div);

  const renderer = new Renderer(div, Renderer.Backends.SVG);
  renderer.resize(width, system.height);

  const resa = disegnaDentro(renderer.getContext(), score, system, width, selezionate);
  return { svg: div.firstChild, boxes: resa.boxes };
}

function disegnaDentro(contesto, score, system, width, selezionate) {
  const quante = system.to - system.from + 1;
  const utile = width - MARGINE * 2;
  const larghezzaBase = (utile - EXTRA_PRIMA_BATTUTA) / quante;

  const boxes = [];
  const perLegature = [];
  let x = MARGINE;

  for (let i = system.from; i <= system.to; i++) {
    const primaDelSistema = i === system.from;
    const larghezza = larghezzaBase + (primaDelSistema ? EXTRA_PRIMA_BATTUTA : 0);
    const { pezzi } = disegnaBattuta(contesto, score, i, x, larghezza, primaDelSistema, selezionate);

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
  return { boxes };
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

/**
 * I riquadri si tengono sempre nelle coordinate naturali del disegno, senza
 * ingrandimento: la cima di un sistema è la somma delle altezze di quelli
 * sopra, non la sua posizione sullo schermo. Mescolare le due cose rompe il
 * tocco appena si ingrandisce.
 */
function riquadriAssoluti(systems, indice, boxes) {
  let cima = 0;
  for (let i = 0; i < indice; i++) cima += systems[i].height;
  return boxes.map((r) => ({ ...r, y: r.y + cima }));
}

export const ZOOM_MINIMO = 0.6;
export const ZOOM_MASSIMO = 3;

/** Applica l'ingrandimento: gli SVG scalano senza perdere nitidezza. */
export function applicaZoom(view, zoom) {
  view.zoom = Math.max(ZOOM_MINIMO, Math.min(ZOOM_MASSIMO, zoom));
  view.divs.forEach((div, i) => {
    const svg = div.firstChild;
    if (!svg) return;
    svg.style.width = `${view.width * view.zoom}px`;
    svg.style.height = `${view.systems[i].height * view.zoom}px`;
  });
  return view.zoom;
}

export function renderScore(container, score, { measuresPerSystem = 4, selezionate } = {}) {
  const width = container.clientWidth || 800;
  const systems = layoutSystems(score, { width, measuresPerSystem });
  container.textContent = '';

  const divs = [];
  const perSistema = [];

  for (const system of systems) {
    const resa = renderSystem(container, score, system, { width, selezionate });
    const div = resa.svg.parentNode;
    divs.push(div);
    perSistema.push(riquadriAssoluti(systems, divs.length - 1, resa.boxes));
  }

  const view = {
    container,
    measuresPerSystem,
    selezionate: selezionate || new Set(),
    selezionateDisegnate: new Set(selezionate || []),
    zoom: 1,
    width,
    systems,
    divs,
    perSistema,
    boxes: []
  };
  aggiornaRiquadri(view);
  return view;
}

/** Ridà l'ingrandimento a un disegno appena rifatto da zero. */
export function ripristinaZoom(view, zoom) {
  if (zoom && zoom !== 1) applicaZoom(view, zoom);
}

function aggiornaRiquadri(view) {
  view.boxes = view.perSistema.flat();
}

function ridisegnaSistema(view, score, i) {
  const div = view.divs[i];
  div.textContent = '';
  const renderer = new window.VexFlow.Renderer(div, window.VexFlow.Renderer.Backends.SVG);
  renderer.resize(view.width, view.systems[i].height);
  const resa = disegnaDentro(renderer.getContext(), score, view.systems[i], view.width, view.selezionate);
  view.perSistema[i] = riquadriAssoluti(view.systems, i, resa.boxes);
  aggiornaRiquadri(view);
}

/**
 * Ridisegna solo i sistemi in cui la selezione è cambiata: cambiare selezione
 * non tocca il documento, e ridisegnare tutto a ogni tocco si sentirebbe.
 */
export function redrawSelection(view, score) {
  const prima = view.selezionateDisegnate || new Set();
  const adesso = view.selezionate || new Set();

  const cambiate = new Set();
  for (const k of prima) if (!adesso.has(k)) cambiate.add(k);
  for (const k of adesso) if (!prima.has(k)) cambiate.add(k);

  const sistemi = new Set();
  for (const k of cambiate) {
    const battuta = Number(k.split(':')[0]);
    for (const i of invalidate(view.systems, battuta)) sistemi.add(i);
  }

  for (const i of sistemi) ridisegnaSistema(view, score, i);
  view.selezionateDisegnate = new Set(adesso);
  return view;
}

/**
 * Ridisegna il minimo necessario dopo una modifica. Se l'impaginazione non
 * cambia, tocca il solo sistema che contiene la battuta.
 */
export function redrawMeasure(view, score, measureIndex, { shifts = false } = {}) {
  const stessaImpaginazione = !shifts
    && layoutSystems(score, { width: view.width, measuresPerSystem: view.measuresPerSystem })
      .length === view.systems.length;

  if (!stessaImpaginazione) {
    // Non si usa Object.assign: la vista ha campi che vanno sostituiti uno a uno
    // e copiarli alla cieca ha gia' fatto fallire il ridisegno in silenzio.
    const nuova = renderScore(view.container, score, {
      measuresPerSystem: view.measuresPerSystem,
      selezionate: view.selezionate
    });
    view.systems = nuova.systems;
    view.divs = nuova.divs;
    view.perSistema = nuova.perSistema;
    view.width = nuova.width;
    view.boxes = nuova.boxes;
    view.selezionateDisegnate = nuova.selezionateDisegnate;
    applicaZoom(view, view.zoom || 1);
    return view;
  }

  for (const i of invalidate(view.systems, measureIndex)) ridisegnaSistema(view, score, i);
  view.selezionateDisegnate = new Set(view.selezionate || []);
  return view;
}

export { invalidate };
