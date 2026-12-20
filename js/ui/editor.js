import { hitTest } from '../render/hittest.js';
import { applicaZoom, ZOOM_MINIMO, ZOOM_MASSIMO } from '../render/renderer.js';
import { transposeEvent } from '../model/commands.js';
import { keyInForceAt } from '../model/score.js';
import { spellNote, respellWith } from '../model/keys.js';
import { displayName } from '../model/names.js';

const PIXEL_PER_SEMITONO = 9;
const SOGLIA_AREA = 8;
const SOGLIA_MOVIMENTO = 6;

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
    this.scorrimento = null;
    this.partenza = null;
    this.etichetta = null;
    this.riquadro = null;
    this.puntatori = new Map();
    this.pizzicata = null;
    this.onZoom = null;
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

  /** Dove si trova un punto nel disegno, senza l'ingrandimento di mezzo. */
  coordinate(e) {
    const schermo = this.schermo(e.clientX, e.clientY);
    const zoom = this.view.zoom || 1;
    return { x: schermo.x / zoom, y: schermo.y / zoom };
  }

  /** Dove si trova un punto sulla pagina, ingrandimento compreso. */
  schermo(clientX, clientY) {
    const r = this.container.getBoundingClientRect();
    const stile = getComputedStyle(this.container);
    return {
      x: clientX - r.left + this.container.scrollLeft - parseFloat(stile.paddingLeft || 0),
      y: clientY - r.top + this.container.scrollTop - parseFloat(stile.paddingTop || 0)
    };
  }

  giuIlDito(e) {
    this.puntatori.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    // Due dita ingrandiscono. Il gesto in corso si abbandona: con due dita
    // sullo schermo non si sta più selezionando né spostando niente.
    if (this.puntatori.size === 2) {
      this.abbandonaGesto();
      this.pizzicata = this.misuraPizzicata();
      e.preventDefault();
      return;
    }
    if (this.puntatori.size > 2) return;

    const { x, y } = this.coordinate(e);
    const colpito = hitTest(x, y, this.view.boxes);
    const conPenna = e.pointerType === 'pen';

    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // alcuni puntatori non si possono catturare: il gesto funziona lo stesso
    }

    this.partenza = { x, y, colpito, conPenna, mosso: false };

    // Il tocco decide subito la selezione, con la penna come col dito: cosa
    // succede trascinando si decide al primo movimento, non adesso.
    if (colpito) {
      if (!this.selezionata(colpito)) this.select(colpito);
    } else if (!conPenna) {
      this.select([]);
    }

    e.preventDefault();
  }

  muoviIlDito(e) {
    if (this.puntatori.has(e.pointerId)) {
      this.puntatori.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    }

    if (this.pizzicata) {
      this.ingrandisci();
      return;
    }

    const partenza = this.partenza;

    if (partenza && !partenza.mosso) {
      const { x, y } = this.coordinate(e);
      if (Math.abs(x - partenza.x) < SOGLIA_MOVIMENTO
        && Math.abs(y - partenza.y) < SOGLIA_MOVIMENTO) return;

      partenza.mosso = true;

      if (partenza.conPenna) {
        // La penna traccia l'area: è il suo mestiere, e non deve mai scorrere.
        this.area = { xIniziale: partenza.x, yIniziale: partenza.y, x, y };
        if (!partenza.colpito) this.select([]);
      } else if (partenza.colpito) {
        const event = this.eventoDi(partenza.colpito);
        if (event && event.kind === 'note') {
          this.trascinamento = { yIniziale: partenza.y, applicati: 0 };
          this.mostraEtichetta(e);
        }
      } else {
        // Il dito sullo spazio vuoto scorre la partitura, come ci si aspetta
        // da un foglio. L'area si traccia con la penna.
        this.scorrimento = {
          xIniziale: e.clientX,
          yIniziale: e.clientY,
          daSinistra: this.container.scrollLeft,
          dallAlto: this.container.scrollTop
        };
      }
    }

    if (this.scorrimento) {
      this.container.scrollTop = this.scorrimento.dallAlto - (e.clientY - this.scorrimento.yIniziale);
      this.container.scrollLeft = this.scorrimento.daSinistra - (e.clientX - this.scorrimento.xIniziale);
      return;
    }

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
    this.puntatori.delete(e.pointerId);
    if (this.pizzicata) {
      if (this.puntatori.size < 2) this.pizzicata = null;
      else this.pizzicata = this.misuraPizzicata();
      this.rilascia(e);
      return;
    }

    if (this.area) {
      const larga = Math.abs(this.area.x - this.area.xIniziale) > SOGLIA_AREA
        || Math.abs(this.area.y - this.area.yIniziale) > SOGLIA_AREA;
      if (larga) this.selezionaArea(this.area);
      this.area = null;
      this.nascondiRiquadro();
    }

    if (this.trascinamento && this.trascinamento.applicati !== 0) this.history.endGroup();
    this.trascinamento = null;
    this.scorrimento = null;
    this.partenza = null;
    this.nascondiEtichetta();

    this.rilascia(e);
  }

  rilascia(e) {
    if (this.container.hasPointerCapture(e.pointerId)) {
      this.container.releasePointerCapture(e.pointerId);
    }
  }

  abbandonaGesto() {
    if (this.trascinamento && this.trascinamento.applicati !== 0) this.history.endGroup();
    this.trascinamento = null;
    this.scorrimento = null;
    this.partenza = null;
    this.area = null;
    this.nascondiRiquadro();
    this.nascondiEtichetta();
  }

  misuraPizzicata() {
    const [a, b] = [...this.puntatori.values()];
    const distanza = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const centro = { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 };
    const sotto = this.schermo(centro.clientX, centro.clientY);
    const zoom = this.view.zoom || 1;
    return {
      distanza: Math.max(1, distanza),
      zoom,
      // il punto del disegno che sta sotto le dita: deve restare lì
      puntoX: sotto.x / zoom,
      puntoY: sotto.y / zoom
    };
  }

  ingrandisci() {
    if (this.puntatori.size < 2) return;
    const [a, b] = [...this.puntatori.values()];
    const distanza = Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
    const voluto = this.pizzicata.zoom * (distanza / this.pizzicata.distanza);
    const nuovo = Math.max(ZOOM_MINIMO, Math.min(ZOOM_MASSIMO, voluto));
    if (Math.abs(nuovo - (this.view.zoom || 1)) < 0.001) return;

    applicaZoom(this.view, nuovo);

    // si riporta sotto le dita il punto che c'era prima di ingrandire
    const r = this.container.getBoundingClientRect();
    const stile = getComputedStyle(this.container);
    const centroX = (a.clientX + b.clientX) / 2 - r.left - parseFloat(stile.paddingLeft || 0);
    const centroY = (a.clientY + b.clientY) / 2 - r.top - parseFloat(stile.paddingTop || 0);
    this.container.scrollLeft = this.pizzicata.puntoX * nuovo - centroX;
    this.container.scrollTop = this.pizzicata.puntoY * nuovo - centroY;

    if (this.onZoom) this.onZoom(nuovo);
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

  /**
   * Ogni ridisegno completo svuota il contenitore della partitura e si porta
   * via anche il rettangolo di selezione e l'etichetta. Se non si riattaccano,
   * si continua a spostarli fuori dalla pagina: funzionano e non si vedono.
   */
  riattacca(elemento) {
    if (!elemento.isConnected) this.container.appendChild(elemento);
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
    }
    this.riattacca(this.riquadro);
    const zoom = this.view.zoom || 1;
    const stile = getComputedStyle(this.container);
    const scostaX = parseFloat(stile.paddingLeft || 0);
    const scostaY = parseFloat(stile.paddingTop || 0);
    const { xIniziale, yIniziale, x, y } = this.area;

    this.riquadro.style.left = `${Math.min(xIniziale, x) * zoom + scostaX}px`;
    this.riquadro.style.top = `${Math.min(yIniziale, y) * zoom + scostaY}px`;
    this.riquadro.style.width = `${Math.abs(x - xIniziale) * zoom}px`;
    this.riquadro.style.height = `${Math.abs(y - yIniziale) * zoom}px`;
    this.riquadro.hidden = false;
  }

  nascondiRiquadro() {
    if (this.riquadro) this.riquadro.hidden = true;
  }

  mostraEtichetta(e) {
    if (!this.etichetta) {
      this.etichetta = document.createElement('div');
      this.etichetta.className = 'etichetta-nota';
    }
    this.riattacca(this.etichetta);
    const { x, y } = this.schermo(e.clientX, e.clientY);
    const stile = getComputedStyle(this.container);
    this.etichetta.textContent = this.nomeSelezionato();
    this.etichetta.style.left = `${x + parseFloat(stile.paddingLeft || 0) + 18}px`;
    this.etichetta.style.top = `${y + parseFloat(stile.paddingTop || 0) - 34}px`;
    this.etichetta.hidden = false;
  }

  nascondiEtichetta() {
    if (this.etichetta) this.etichetta.hidden = true;
  }
}
