import {
  setDuration, forceAccidental, transposeEvent, toggleTie, toRest, deleteEvent,
  insertMeasure, deleteMeasure, trimTrailingEmptyMeasures,
  setTimeSignature, setClef, setKey, setBpm
} from '../model/commands.js';
import { MODES, respellWith } from '../model/keys.js';
import { timeInForceAt, clefInForceAt, keyInForceAt, bpmInForceAt } from '../model/score.js';
import { splitIntoNoteValues } from '../model/durations.js';
import { applicaATutte } from '../model/selezione.js';

const DURATE = [
  { value: 'w', glifo: '', nome: 'Semibreve' },
  { value: 'h', glifo: '', nome: 'Minima' },
  { value: 'q', glifo: '', nome: 'Semiminima' },
  { value: '8', glifo: '', nome: 'Croma' },
  { value: '16', glifo: '', nome: 'Semicroma' }
];

const ALTERAZIONI = [
  { alter: -1, glifo: '', nome: 'Bemolle' },
  { alter: 0, glifo: '', nome: 'Bequadro' },
  { alter: 1, glifo: '', nome: 'Diesis' }
];

const CHIAVI = [
  { value: 'treble', nome: 'Violino' },
  { value: 'bass', nome: 'Basso' },
  { value: 'alto', nome: 'Contralto' },
  { value: 'tenor', nome: 'Tenore' }
];

const TONICHE = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
const METRICHE = [[2, 4], [3, 4], [4, 4], [5, 4], [3, 8], [6, 8], [9, 8], [12, 8], [2, 2]];
const GRIGLIE = [
  { value: '4', nome: 'Quarti' },
  { value: '8', nome: 'Ottavi' },
  { value: '16', nome: 'Sedicesimi' },
  { value: '8t', nome: 'Terzine di ottavi' },
  { value: '16t', nome: 'Terzine di sedicesimi' }
];

function bottone({ glifo, testo, etichetta, classe, azione, premuto, spento }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tasto' + (classe ? ' ' + classe : '');
  b.setAttribute('aria-label', etichetta);
  b.title = etichetta;
  if (premuto !== undefined) b.setAttribute('aria-pressed', String(premuto));
  if (spento) b.disabled = true;

  if (glifo) {
    const s = document.createElement('span');
    s.className = 'musica';
    s.textContent = glifo;
    b.appendChild(s);
  }
  if (testo) {
    const s = document.createElement('span');
    s.textContent = testo;
    b.appendChild(s);
  }
  if (azione) b.addEventListener('click', azione);
  return b;
}

function divisore() {
  const d = document.createElement('span');
  d.className = 'divisore';
  return d;
}

function spinge() {
  const s = document.createElement('span');
  s.className = 'spinge';
  return s;
}

function menu(etichetta, voci, { testo } = {}) {
  const guscio = document.createElement('span');
  guscio.className = 'con-menu';

  const apri = bottone({ testo: testo || etichetta, etichetta, premuto: false });
  const pannello = document.createElement('div');
  pannello.className = 'menu';
  pannello.hidden = true;

  for (const voce of voci) {
    const riga = document.createElement('button');
    riga.type = 'button';
    riga.className = 'voce' + (voce.scelta ? ' scelta' : '');
    riga.textContent = voce.nome;
    riga.addEventListener('click', () => {
      pannello.hidden = true;
      apri.setAttribute('aria-pressed', 'false');
      voce.azione();
    });
    pannello.appendChild(riga);
  }

  apri.addEventListener('click', () => {
    const chiuso = pannello.hidden;
    for (const altro of document.querySelectorAll('.menu')) altro.hidden = true;
    for (const altro of document.querySelectorAll('.con-menu .tasto')) altro.setAttribute('aria-pressed', 'false');
    pannello.hidden = !chiuso;
    apri.setAttribute('aria-pressed', String(chiuso));
  });

  guscio.append(apri, pannello);
  return guscio;
}

export function mountToolbar({ barra, barraNota, score, history, editor, onChange, onExport }) {
  const esegui = (comando, strutturale = false) => {
    history.run(comando);
    onChange({ strutturale });
    disegna();
  };

  // Diesis e bemolle alzano e abbassano di un semitono, come in MuseScore, e
  // fissano anche come la nota va scritta. Il bequadro toglie solo la scrittura
  // forzata e lascia l'altezza dov'è.
  function alteraSelezione(alter) {
    if (alter === 0) {
      suTutte((ref) => forceAccidental({ ...ref, alter: null }), 'bequadro', true);
      return;
    }

    suTutte((ref, event) => {
      const dopo = Math.max(0, Math.min(127, event.midi + alter));
      return respellWith(dopo, alter)
        ? gruppoAlterazione(ref, alter)
        : transposeEvent({ ...ref, semitones: alter });
    }, alter > 0 ? 'diesis' : 'bemolle', true);
  }

  // Alzare o abbassare di un semitono e insieme fissare come la nota va
  // scritta sono due comandi: si fondono in uno solo perché l'annulla li
  // riporti indietro insieme.
  function gruppoAlterazione(ref, alter) {
    return {
      scope: [ref.measure],
      apply(partitura) {
        transposeEvent({ ...ref, semitones: alter }).apply(partitura);
        forceAccidental({ ...ref, alter }).apply(partitura);
      }
    };
  }

  function selezione() {
    const ref = editor.getSelection();
    if (!ref) return null;
    const measure = score.measures[ref.measure];
    const event = measure && measure.events[ref.index];
    return event ? { ref, event } : null;
  }

  /**
   * Un comando si applica a tutta la selezione, in un solo annulla. Si parte
   * dal fondo: cambiare la durata di una nota sposta gli indici di quelle che
   * vengono dopo nella stessa battuta.
   */
  function suTutte(costruisci, etichetta, soloNote = false) {
    const fatti = applicaATutte({
      score,
      history,
      refs: editor.getSelections(),
      costruisci,
      label: etichetta,
      soloNote
    });
    if (!fatti) return;
    onChange({ strutturale: true });
    disegna();
  }

  // Chiave, tonalità, metrica e tempo si applicano dalla battuta selezionata in
  // avanti: è così che si cambia metrica a metà brano. Senza selezione valgono
  // dall'inizio.
  function dove() {
    const ref = editor.getSelection();
    return ref && score.measures[ref.measure] ? ref.measure : 0;
  }

  function disegnaAlto() {
    barra.textContent = '';
    const at = dove();
    const key = keyInForceAt(score, at);
    const time = timeInForceAt(score, at);
    const clef = clefInForceAt(score, at);
    const bpm = bpmInForceAt(score, at);
    const nomeChiave = (CHIAVI.find((c) => c.value === clef) || CHIAVI[0]).nome;

    barra.append(
      bottone({ testo: 'Registra', etichetta: 'Registra — arriva con l\'ascolto dal vivo', classe: 'registra', spento: true }),
      bottone({ testo: '▶', etichetta: 'Riproduci — arriva con l\'ascolto dal vivo', spento: true }),
      divisore(),

      menu('Tempo', [40, 60, 72, 80, 90, 100, 112, 120, 140, 160, 180, 200].map((valore) => ({
        nome: `♩ = ${valore}`,
        scelta: valore === bpm,
        azione: () => esegui(setBpm({ at: dove(), bpm: valore }))
      })), { testo: `♩ = ${bpm}` }),

      menu('Tonalità e modo', TONICHE.flatMap((nome, tonicPc) =>
        Object.keys(MODES).map((mode) => ({
          nome: `${nome} ${mode}`,
          scelta: tonicPc === key.tonicPc && mode === key.mode,
          azione: () => esegui(setKey({ at: dove(), tonicPc, mode }), true)
        }))
      ), { testo: `${TONICHE[key.tonicPc]} ${key.mode}` }),

      menu('Metrica', METRICHE.map(([n, d]) => ({
        nome: `${n}/${d}`,
        scelta: n === time[0] && d === time[1],
        azione: () => esegui(setTimeSignature({ at: dove(), time: [n, d] }), true)
      })), { testo: `${time[0]}/${time[1]}` }),

      menu('Chiave', CHIAVI.map((c) => ({
        nome: c.nome,
        scelta: c.value === clef,
        azione: () => esegui(setClef({ at: dove(), clef: c.value }), true)
      })), { testo: nomeChiave }),

      menu('Griglia di quantizzazione', GRIGLIE.map((g) => ({
        nome: g.nome,
        scelta: g.value === score.settings.grid,
        azione: () => { score.settings.grid = g.value; onChange({}); disegna(); }
      })), { testo: 'Griglia' }),

      spinge(),

      menu('Battute', [
        { nome: 'Aggiungi una battuta in fondo', azione: () => esegui(insertMeasure({ at: score.measures.length }), true) },
        { nome: 'Togli le battute vuote in fondo', azione: () => esegui(trimTrailingEmptyMeasures(), true) },
        { nome: 'Cancella l\'ultima battuta', azione: () => esegui(deleteMeasure({ at: score.measures.length - 1 }), true) }
      ], { testo: `${score.measures.length} battute` }),

      menu('Nomi delle note', [
        { nome: 'Do Re Mi', scelta: score.settings.naming !== 'en', azione: () => { score.settings.naming = 'it'; onChange({}); disegna(); } },
        { nome: 'C D E', scelta: score.settings.naming === 'en', azione: () => { score.settings.naming = 'en'; onChange({}); disegna(); } }
      ], { testo: score.settings.naming === 'en' ? 'C D E' : 'Do Re Mi' }),

      menu('Esporta', [
        { nome: 'MusicXML, per MuseScore', azione: () => onExport('musicxml') },
        { nome: 'MIDI', azione: () => onExport('midi') },
        { nome: 'PDF, dalla stampa', azione: () => onExport('pdf') }
      ], { testo: 'Esporta' }),

      divisore(),
      bottone({ testo: '↺', etichetta: 'Annulla', spento: !history.canUndo(), azione: () => { history.undo(); onChange({ strutturale: true }); disegna(); } }),
      bottone({ testo: '↻', etichetta: 'Ripeti', spento: !history.canRedo(), azione: () => { history.redo(); onChange({ strutturale: true }); disegna(); } })
    );
  }

  function disegnaNota() {
    barraNota.textContent = '';
    const scelta = selezione();

    if (!scelta) {
      const avviso = document.createElement('span');
      avviso.className = 'spiega';
      avviso.textContent = 'Tocca una nota per modificarla';
      barraNota.appendChild(avviso);
      return;
    }

    const { ref, event } = scelta;
    const valori = splitIntoNoteValues(event.quarters);
    const attuale = valori.length === 1 ? valori[0] : null;

    // La durata si cambia a una nota per volta: allungarne una si mangia quella
    // che viene dopo, e farlo su cinque note insieme ne lascia una sola e un
    // mucchio di pause. Tutti gli altri comandi valgono su tutta la selezione.
    const unaSola = editor.getSelections().length <= 1;
    const perche = unaSola ? '' : ' — si cambia una nota per volta';

    for (const d of DURATE) {
      barraNota.appendChild(bottone({
        glifo: d.glifo,
        etichetta: d.nome + perche,
        premuto: Boolean(attuale && attuale.value === d.value),
        spento: !unaSola,
        azione: () => esegui(setDuration({ ...ref, value: d.value, dots: attuale ? attuale.dots : 0 }))
      }));
    }

    barraNota.appendChild(bottone({
      glifo: '',
      etichetta: 'Punto di valore' + perche,
      premuto: Boolean(attuale && attuale.dots),
      spento: !attuale || !unaSola,
      azione: () => esegui(setDuration({ ...ref, value: attuale.value, dots: attuale.dots ? 0 : 1 }))
    }));

    barraNota.appendChild(divisore());

    const nota = event.kind === 'note';
    for (const a of ALTERAZIONI) {
      barraNota.appendChild(bottone({
        glifo: a.glifo,
        etichetta: a.nome,
        spento: !nota,
        azione: () => alteraSelezione(a.alter)
      }));
    }

    barraNota.append(
      divisore(),
      bottone({
        testo: '⌒',
        etichetta: 'Legatura di valore con la nota seguente',
        spento: !nota,
        premuto: Boolean(event.tiedToNext),
        azione: () => suTutte((r) => toggleTie(r), 'legatura')
      }),
      bottone({
        glifo: '',
        etichetta: 'Trasforma in pausa',
        spento: !nota,
        azione: () => suTutte((r) => toRest(r), 'pausa')
      }),
      bottone({
        testo: 'Elimina',
        etichetta: 'Elimina e lascia una pausa',
        azione: () => suTutte((r) => deleteEvent(r), 'elimina')
      }),
      spinge(),
      bottone({
        testo: editor.nomeSelezionato(),
        etichetta: 'Nota selezionata',
        classe: 'nome-nota',
        spento: true
      })
    );
  }

  function disegna() {
    disegnaAlto();
    disegnaNota();
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.con-menu')) return;
    for (const pannello of document.querySelectorAll('.menu')) pannello.hidden = true;
    for (const apri of document.querySelectorAll('.con-menu .tasto')) apri.setAttribute('aria-pressed', 'false');
  });

  disegna();
  return { disegna };
}
