import { hitTest } from '../render/hittest.js';
import { transposeEvent } from '../model/commands.js';
import { keyInForceAt } from '../model/score.js';
import { spellNote, respellWith } from '../model/keys.js';
import { displayName } from '../model/names.js';

const PIXEL_PER_SEMITONO = 9;
const SOGLIA_AREA = 8;

export function chiave(ref) {
  return `${ref.measure}:${ref.index}`;
}

export class Editor {
  constructor({ container, score, history, view, onChange }) {
    this.container = container;
    this.score = score;
    this.history = history;
    this.view = view;
    this.onChange = onChange || (() => {});
    this.selezioni = [];
    this.trascinamento = null;
    this.area = null;
    this.etichetta = null;
    this.riquadro = null;
    view.selezionate = new Set();
  }

  mount() {
    this.container.addEventListener('pointerdown', (e) => this.giuIlDito(e));
    this.container.addEventListener('pointermove', (e) => this.muoviIlDito(e));
    this.container.addEventListener('pointerup', (e) => this.alzaIlDito(e));
    this.container.addEventListener('pointercancel', (e) => this.alzaIlDito(e));
    return this;
  }

  getSelection() {
    return this.selezioni[0] || null;
  }

  getSelections() {
    return this.selezioni;
  }

  select(refs) {
    this.selezioni = Array.isArray(refs) ? refs : (refs ? [refs] : []);
    this.view.selezionate = new Set(this.selezioni.map(chiave));
    this.onChange({ tipo: 'selezione' });
  }

  coordinate(e) {
    const r = this.container.getBoundingClientRect();
    return {
      x: e.clientX - r.left + this.container.scrollLeft,
      y: e.clientY - r.top + this.container.scrollTop
    };
  }

  giuIlDito(e) {
    const { x, y } = this.coordinate(e);
    const colpito = hitTest(x, y, this.view.boxes);
    const conPenna = e.pointerType === 'pen';

    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // alcuni puntatori non si possono catturare: il gesto funziona lo stesso
    }

    // La penna traccia sempre un'area: è il suo mestiere. Il dito sposta la
    // nota che tocca, e traccia l'area solo partendo da uno spazio vuoto.
    if (conPenna || !colpito) {
      this.area = { xIniziale: x, yIniziale: y, x, y, aggiunge: colpito && conPenna };
      if (!conPenna) this.select([]);
      e.preventDefault();
      return;
    }

    if (!this.selezionata(colpito)) this.select(colpito);

    const event = this.eventoDi(colpito);
    this.trascinamento = event && event.kind === 'note'
      ? { yIniziale: y, applicati: 0 }
      : null;

    if (this.trascinamento) this.mostraEtichetta(e);
    e.preventDefault();
  }

  muoviIlDito(e) {
    if (this.area) {
      const { x, y } = this.coordinate(e);
      this.area.x = x;
      this.area.y = y;
      this.mostraRiquadro();
      return;
    }

    if (!this.trascinamento) return;
    const { y } = this.coordinate(e);
    const voluti = Math.round((this.trascinamento.yIniziale - y) / PIXEL_PER_SEMITONO);
    const delta = voluti - this.trascinamento.applicati;
    if (delta === 0) {
      this.mostraEtichetta(e);
      return;
    }

    if (this.trascinamento.applicati === 0) this.history.beginGroup('trascinamento');
    for (const ref of this.noteSelezionate()) {
      this.history.run(transposeEvent({ ...ref, semitones: delta }));
    }
    this.trascinamento.applicati = voluti;

    this.onChange({ tipo: 'nota', measure: this.getSelection().measure });
    this.mostraEtichetta(e);
  }

  alzaIlDito(e) {
    if (this.area) {
      const larga = Math.abs(this.area.x - this.area.xIniziale) > SOGLIA_AREA
        || Math.abs(this.area.y - this.area.yIniziale) > SOGLIA_AREA;
      if (larga) this.selezionaArea(this.area);
      else if (this.area.aggiunge) this.select([]);
      this.area = null;
      this.nascondiRiquadro();
    }

    if (this.trascinamento && this.trascinamento.applicati !== 0) this.history.endGroup();
    this.trascinamento = null;
    this.nascondiEtichetta();

    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
  }

  selezionaArea({ xIniziale, yIniziale, x, y }) {
    const sinistra = Math.min(xIniziale, x);
    const destra = Math.max(xIniziale, x);
    const alto = Math.min(yIniziale, y);
    const basso = Math.max(yIniziale, y);

    const dentro = this.view.boxes.filter((b) =>
      b.x + b.w >= sinistra && b.x <= destra && b.y + b.h >= alto && b.y <= basso);

    const viste = new Set();
    const refs = [];
    for (const b of dentro) {
      const ref = { measure: b.measure, index: b.index };
      if (viste.has(chiave(ref))) continue;
      viste.add(chiave(ref));
      refs.push(ref);
    }
    refs.sort((a, b) => a.measure - b.measure || a.index - b.index);
    this.select(refs);
  }

  selezionata(ref) {
    return this.view.selezionate.has(chiave(ref));
  }

  eventoDi(ref) {
    const battuta = this.score.measures[ref.measure];
    return battuta && battuta.events[ref.index];
  }

  noteSelezionate() {
    return this.selezioni.filter((ref) => {
      const event = this.eventoDi(ref);
      return event && event.kind === 'note';
    });
  }

  nomeSelezionato() {
    const ref = this.getSelection();
    const event = ref && this.eventoDi(ref);
    if (!event || event.kind !== 'note') return '';
    if (this.selezioni.length > 1) return `${this.selezioni.length} note`;

    const key = keyInForceAt(this.score, ref.measure);
    const scritta = (event.forcedAccidental === undefined
      ? null
      : respellWith(event.midi, event.forcedAccidental)) || spellNote(event.midi, key);
    return displayName(scritta, this.score.settings.naming, { octave: true });
  }

  mostraRiquadro() {
    if (!this.riquadro) {
      this.riquadro = document.createElement('div');
      this.riquadro.className = 'area-selezione';
      this.container.appendChild(this.riquadro);
    }
    const { xIniziale, yIniziale, x, y } = this.area;
    this.riquadro.style.left = `${Math.min(xIniziale, x)}px`;
    this.riquadro.style.top = `${Math.min(yIniziale, y)}px`;
    this.riquadro.style.width = `${Math.abs(x - xIniziale)}px`;
    this.riquadro.style.height = `${Math.abs(y - yIniziale)}px`;
    this.riquadro.hidden = false;
  }

  nascondiRiquadro() {
    if (this.riquadro) this.riquadro.hidden = true;
  }

  mostraEtichetta(e) {
    if (!this.etichetta) {
      this.etichetta = document.createElement('div');
      this.etichetta.className = 'etichetta-nota';
      this.container.appendChild(this.etichetta);
    }
    const { x, y } = this.coordinate(e);
    this.etichetta.textContent = this.nomeSelezionato();
    this.etichetta.style.left = `${x + 18}px`;
    this.etichetta.style.top = `${y - 34}px`;
    this.etichetta.hidden = false;
  }

  nascondiEtichetta() {
    if (this.etichetta) this.etichetta.hidden = true;
  }
}
