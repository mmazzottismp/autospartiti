import { hitTest } from '../render/hittest.js';
import { transposeEvent } from '../model/commands.js';
import { keyInForceAt } from '../model/score.js';
import { spellNote, respellWith } from '../model/keys.js';
import { displayName } from '../model/names.js';

const PIXEL_PER_SEMITONO = 9;

export class Editor {
  constructor({ container, score, history, view, onChange }) {
    this.container = container;
    this.score = score;
    this.history = history;
    this.view = view;
    this.onChange = onChange || (() => {});
    this.selezione = null;
    this.trascinamento = null;
    this.etichetta = null;
  }

  mount() {
    this.container.addEventListener('pointerdown', (e) => this.giuIlDito(e));
    this.container.addEventListener('pointermove', (e) => this.muoviIlDito(e));
    this.container.addEventListener('pointerup', (e) => this.alzaIlDito(e));
    this.container.addEventListener('pointercancel', (e) => this.alzaIlDito(e));
    return this;
  }

  getSelection() {
    return this.selezione;
  }

  select(ref) {
    this.selezione = ref;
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
    if (!colpito) return;

    this.selezione = colpito;
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // alcuni puntatori non si possono catturare: il trascinamento funziona lo stesso
    }

    const event = this.eventoSelezionato();
    this.trascinamento = event && event.kind === 'note'
      ? { yIniziale: y, applicati: 0 }
      : null;

    this.onChange({ tipo: 'selezione' });
    if (this.trascinamento) this.mostraEtichetta(e);
    e.preventDefault();
  }

  muoviIlDito(e) {
    if (!this.trascinamento) return;
    const { y } = this.coordinate(e);
    const voluti = Math.round((this.trascinamento.yIniziale - y) / PIXEL_PER_SEMITONO);
    const delta = voluti - this.trascinamento.applicati;
    if (delta === 0) {
      this.mostraEtichetta(e);
      return;
    }

    if (this.trascinamento.applicati === 0) this.history.beginGroup('trascinamento');
    this.history.run(transposeEvent({ ...this.selezione, semitones: delta }));
    this.trascinamento.applicati = voluti;

    this.onChange({ tipo: 'nota', measure: this.selezione.measure });
    this.mostraEtichetta(e);
  }

  alzaIlDito(e) {
    if (this.trascinamento && this.trascinamento.applicati !== 0) this.history.endGroup();
    this.trascinamento = null;
    this.nascondiEtichetta();
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
  }

  eventoSelezionato() {
    if (!this.selezione) return null;
    const battuta = this.score.measures[this.selezione.measure];
    return battuta && battuta.events[this.selezione.index];
  }

  nomeSelezionato() {
    const event = this.eventoSelezionato();
    if (!event || event.kind !== 'note') return '';
    const key = keyInForceAt(this.score, this.selezione.measure);
    const scritta = (event.forcedAccidental === undefined
      ? null
      : respellWith(event.midi, event.forcedAccidental)) || spellNote(event.midi, key);
    return displayName(scritta, this.score.settings.naming, { octave: true });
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
