# Autospartiti — Piano 1: fondamenta

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un editor di partiture completo, a dito, installabile sull'iPad, che salva da solo ed esporta in MusicXML, MIDI e PDF — più la prova sul campo che il microfono funziona nella PWA installata.

**Architecture:** Documento in memoria con struttura propria, modificato solo attraverso comandi reversibili; VexFlow disegna, non decide. La partitura è divisa in sistemi disegnati separatamente, così una modifica ridisegna una riga sola. Tutta la logica che non tocca il DOM sta in moduli puri, collaudati in Node senza browser.

**Tech Stack:** Moduli ES nativi, nessun bundler, nessuna dipendenza a runtime. VexFlow 5.12.0 come file unico locale. `node --test` per i collaudi. `python -m http.server` per provare in locale. GitHub Pages per pubblicare.

**Spec:** [docs/superpowers/specs/2026-12-20-autospartiti-design.md](../specs/2026-12-20-autospartiti-design.md)

## Divisione in piani

Questo è il primo di tre. Produce software finito e usabile da solo: si scrive una partitura a dito, si salva, si esporta in MuseScore.

| Piano | Contenuto | Risultato |
|---|---|---|
| **1 — Fondamenta** (questo) | prova iPad, PWA, documento, comandi, armature e modi, disegno, tocco, persistenza, esportazione | Un editor di partiture funzionante |
| 2 — Ascolto | ingresso audio, rilevamento altezza, attacchi, quantizzazione ritmica, metronomo, riproduzione | La trascrizione dal vivo |
| 3 — Accordi | cromagramma, riconoscimento, sigle sopra il rigo, `harmony` in MusicXML | Il riconoscimento accordi |

## Global Constraints

- **VexFlow 5.12.0**, copia locale in `vendor/vexflow-bravura.js`. Si carica con un `<script>` normale prima dei moduli e si usa da `window.VexFlow` (il bundle è UMD e registra il globale da sé).
- **`await document.fonts.ready` prima di qualunque misura o disegno.** Il bundle avvia il caricamento di Bravura senza attenderlo: misurare prima significa misurare con il font sbagliato.
- **Nessuna dipendenza a runtime, nessun passo di costruzione.** Moduli ES nativi.
- **Nessun pacchetto npm installato.** I collaudi girano con `node --test`, che è integrato in Node 24.
- **Percorsi sempre relativi**, mai assoluti: GitHub Pages serve il sito da una sottocartella (`/autospartiti/`), e un percorso che comincia con `/` si rompe lì e non in locale.
- **Nomi di file e cartelle tutti minuscoli**, senza spazi: Windows non distingue maiuscole e minuscole, il server di GitHub Pages sì.
- **Nessun commento nei file JavaScript serviti al browser** (regola `~/.claude/rules/commenti-js-frontend.md`: l'app esce da Orange1). I file di collaudo girano in Node, non arrivano al browser, e i commenti lì sono ammessi. Le spiegazioni stanno nel documento di progetto.
- **Identificatori in inglese, testi dell'interfaccia in italiano.**
- **Partitura in bianco e nero.** Nessun colore dentro il pentagramma; un solo colore d'accento ammesso nell'interfaccia.
- `.gitattributes` con `* text=auto eol=lf`: si sviluppa su Windows e si serve da Linux.

## Review Focus

Casi che la specifica implica ma di cui non parla, in ordine di quanto farebbero male:

1. **Una durata che non entra nella battuta.** Allungare l'ultima nota di una battuta piena deve essere rifiutato o troncato, mai produrre una battuta da cinque movimenti su quattro. → collaudo in Task 5.
2. **Il salvataggio che fallisce in silenzio.** IndexedDB assente, bloccato o pieno (navigazione privata, spazio esaurito): l'utente deve vederlo, perché "perdere il lavoro" è un anti obiettivo dichiarato. → collaudo in Task 10.
3. **Cambiare metrica su un brano già scritto.** Le battute non tornano più: il contenuto va ridistribuito sulle battute nuove, non troncato né perso. → collaudo in Task 5.
4. **Condivisione assente o annullata.** Se `navigator.share` non c'è o l'utente chiude il pannello, l'app non deve dire che l'esportazione è riuscita. → collaudo in Task 13.
5. **Altezze fuori dal mondo.** Trascinando una nota oltre MIDI 0 o 127, o scrivendo note con dodici tagli addizionali: l'altezza si ferma agli estremi e il disegno non esplode. → collaudo in Task 5.

---

### Task 1: Banco di prova sull'iPad

Prima di costruire qualunque cosa va sciolto il rischio numero uno della specifica: il microfono nella PWA installata. È una pagina sola, resta nel repository e serve a rifare la prova ogni volta che iPadOS cambia.

**Richiede un'azione di Manuel:** creare il repository su GitHub e accendere Pages. Senza HTTPS il microfono non parte, e l'iPad non può raggiungere il `localhost` del PC.

**Files:**
- Create: `.gitattributes`, `.gitignore`, `README.md`
- Create: `prova/index.html`, `prova/manifest.webmanifest`, `prova/sw.js`, `prova/probe-worklet.js`

**Interfaces:**
- Produces: l'esito della prova, scritto in `prova/esito.md`. Decide se il Piano 2 potrà contare sulla PWA installata o dovrà ripiegare sulla scheda di Safari.

- [ ] **Step 1: Inizializzare il repository**

```bash
git init
git add .gitattributes .gitignore README.md
git commit -m "chore: inizializza il repository"
```

`.gitattributes` contiene `* text=auto eol=lf`.

- [ ] **Step 2: Scrivere la pagina di prova**

Una pagina sola, senza dipendenze, che su un tocco del pulsante "Ascolta":
- crea `AudioContext` e chiama `getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })` **dentro lo stesso gestore del tocco, senza `await` in mezzo**;
- carica `probe-worklet.js` come `AudioWorklet` e mostra a schermo, aggiornati di continuo: livello in dB, frequenza fondamentale grezza (autocorrelazione, una ventina di righe, serve solo a vedere che arrivi un numero sensato), `audioContext.sampleRate`, e `label` di ogni voce restituita da `enumerateDevices()`;
- mostra se `window.matchMedia('(display-mode: standalone)').matches` è vero, cioè se sta girando installata;
- ha un pulsante "Condividi un file di prova" che costruisce un `File` di testo e lo passa a `navigator.share({ files: [file] })`, mostrando a schermo cosa succede;
- registra in pagina ogni errore, con nome ed eventuale messaggio: su iOS gli errori del microfono sono muti se non si guardano.

`sw.js` mette in cache i quattro file di `prova/` e serve prima dalla cache. `manifest.webmanifest` ha `display: "standalone"` e `start_url: "./"`.

- [ ] **Step 3: Provare in locale**

Run: `python -m http.server 8000` e aprire `http://localhost:8000/prova/`
Expected: il livello si muove parlando, la frequenza è plausibile (una voce maschile sta fra 85 e 180 Hz), nessun errore in console.

- [ ] **Step 4: Pubblicare e provare sull'iPad**

Manuel crea il repository su GitHub e accende Pages sul ramo principale. Poi, sull'iPad, in quest'ordine:

1. aprire `https://<utente>.github.io/<repo>/prova/` in **Safari**, concedere il microfono, verificare che il livello si muova;
2. **aggiungere a Home**, aprire dall'icona, rifare la prova;
3. **chiudere l'app dal selettore e riaprirla**, rifare la prova — è il caso che risulta rotto nelle segnalazioni;
4. collegare l'**iRig HD 2** e vedere se il segnale cambia e cosa compare in `enumerateDevices()`;
5. provare la **condivisione del file**;
6. mettere l'iPad in **modalità aereo** e verificare che l'app si apra lo stesso.

- [ ] **Step 5: Scrivere l'esito**

In `prova/esito.md`: data, versione di iPadOS, e per ciascuno dei sei punti cosa è successo. Se il punto 3 fallisce, scriverlo a chiare lettere: il Piano 2 dovrà prevedere la riacquisizione dello stream al rientro in primo piano, e l'installazione in home screen potrebbe non essere la strada.

- [ ] **Step 6: Commit**

```bash
git add prova/ && git commit -m "feat: banco di prova audio per iPad"
```

---

### Task 2: Impalcatura dell'applicazione e PWA

**Files:**
- Create: `index.html`, `manifest.webmanifest`, `sw.js`, `css/app.css`
- Create: `vendor/vexflow-bravura.js` (copia di VexFlow 5.12.0)
- Create: `js/render/renderer.js`
- Create: `test/sw-cache.test.js`, `tools/list-assets.mjs`

**Interfaces:**
- Produces: `listAssets(rootDir) -> string[]` in `tools/list-assets.mjs` — i percorsi relativi di tutti i file che l'app serve, in ordine; `renderEmptyStave(container, { clef, keySignature, timeSignature })` in `js/render/renderer.js`.

- [ ] **Step 1: Scaricare VexFlow**

```bash
mkdir -p vendor && curl -sL -o vendor/vexflow-bravura.js \
  https://cdn.jsdelivr.net/npm/vexflow@5.12.0/build/cjs/vexflow-bravura.js
```

Verificare che il file pesi circa 1,03 MB e che la prima riga citi `VexFlow 5.12.0`.

- [ ] **Step 2: Scrivere il collaudo che fallisce**

```javascript
// test/sw-cache.test.js
test('il service worker mette in cache tutti i file serviti', () => {
  const onDisk = listAssets(repoRoot).filter(p => !p.startsWith('prova/'));
  const cached = extractCacheList(readFileSync('sw.js', 'utf8'));
  assert.deepEqual(onDisk.sort(), cached.sort());
});
```

È il collaudo che impedisce il difetto classico: si aggiunge un file, ci si dimentica di metterlo in cache, e l'app smette di funzionare senza rete.

- [ ] **Step 3: Eseguire il collaudo e vederlo fallire**

Run: `node --test test/sw-cache.test.js`
Expected: FAIL, `sw.js` non esiste.

- [ ] **Step 4: Scrivere l'impalcatura**

`index.html`: `<script src="vendor/vexflow-bravura.js"></script>` prima dei moduli, un `<main id="partitura">` e la barra degli strumenti vuota. `sw.js` con cache-first e il numero di versione nel nome della cache. `css/app.css` con sfondo bianco, nero per la partitura, rispetto dell'area sicura (`env(safe-area-inset-*)`).

`renderEmptyStave` attende `document.fonts.ready`, poi disegna con `VexFlow.Renderer` in SVG un rigo vuoto con chiave, armatura e metrica indicate.

- [ ] **Step 5: Eseguire il collaudo e vederlo passare**

Run: `node --test test/sw-cache.test.js`
Expected: PASS

- [ ] **Step 6: Verificare nel browser**

Run: `python -m http.server 8000`, aprire `http://localhost:8000/`
Expected: un pentagramma vuoto con chiave di violino, nero su bianco, nessun errore in console. Con la rete disattivata negli strumenti di sviluppo e un ricaricamento, la pagina si apre lo stesso.

- [ ] **Step 7: Commit**

```bash
git add . && git commit -m "feat: impalcatura PWA e disegno di un rigo vuoto"
```

---

### Task 3: Tonalità, modi, nomi delle note

Logica pura, nessun DOM. È la parte che la specifica definisce in modo più preciso (punto 7.3) e va collaudata fitta.

**Files:**
- Create: `js/model/keys.js`, `js/model/names.js`
- Create: `test/keys.test.js`, `test/names.test.js`

**Interfaces:**
- Produces:
  - `MODES` in `keys.js`: `{ ionio: 0, dorico: 2, frigio: 4, lidio: 5, misolidio: 7, eolio: 9, locrio: 11 }` (semitoni da sottrarre alla tonica per ottenere la maggiore di riferimento).
  - `keySignatureFor(tonicPc: number, mode: string) -> { vexKey: string, fifths: number }` — `vexKey` è il nome che VexFlow accetta (`"C"`, `"F#"`, `"Bb"`), `fifths` il numero con segno per MusicXML.
  - `scalePitchClasses(tonicPc, mode) -> number[]` — le sette classi di altezza del modo.
  - `spellNote(midi: number, key: { tonicPc, mode }) -> { step: string, alter: number, octave: number }` — `step` è `"A"`…`"G"`, `alter` è −1, 0 o 1.
  - `displayName(spelled, naming: 'it'|'en') -> string` in `names.js`.
  - `chordName(rootPc, quality, naming) -> string` in `names.js` (serve al Piano 3; qui basta che esista e sia collaudata).

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
// test/keys.test.js
test('l armatura di un modo è quella della sua maggiore di riferimento', () => {
  assert.equal(keySignatureFor(2, 'dorico').vexKey, 'C');     // Re dorico
  assert.equal(keySignatureFor(7, 'misolidio').vexKey, 'C');  // Sol misolidio
  assert.equal(keySignatureFor(5, 'lidio').vexKey, 'C');      // Fa lidio
  assert.equal(keySignatureFor(11, 'locrio').vexKey, 'C');    // Si locrio
  assert.equal(keySignatureFor(0, 'ionio').vexKey, 'C');      // Do ionio
  assert.equal(keySignatureFor(9, 'eolio').fifths, 0);        // La eolio
});

test('oltre sette alterazioni si usa l equivalente enarmonico', () => {
  // Re diesis lidio avrebbe bisogno di nove diesis
  const k = keySignatureFor(3, 'lidio');
  assert.ok(Math.abs(k.fifths) <= 7);
  assert.equal(k.vexKey, 'Db');
});

test('le note del modo sono sette e partono dalla tonica', () => {
  assert.deepEqual(scalePitchClasses(2, 'dorico'), [2, 4, 5, 7, 9, 11, 0]);
});

test('il nome della nota segue la tonalità, non solo l altezza', () => {
  assert.deepEqual(spellNote(66, { tonicPc: 7, mode: 'ionio' }),
    { step: 'F', alter: 1, octave: 4 });   // in Sol: fa diesis
  assert.deepEqual(spellNote(66, { tonicPc: 10, mode: 'ionio' }),
    { step: 'G', alter: -1, octave: 4 });  // in Si bemolle: sol bemolle
});

// test/names.test.js
test('i nomi si mostrano nelle due notazioni', () => {
  const fad = { step: 'F', alter: 1, octave: 4 };
  assert.equal(displayName(fad, 'it'), 'Fa#');
  assert.equal(displayName(fad, 'en'), 'F#');
  assert.equal(chordName(9, 'min7', 'it'), 'Lam7');
  assert.equal(chordName(9, 'min7', 'en'), 'Am7');
});
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/keys.test.js test/names.test.js`
Expected: FAIL, i moduli non esistono.

- [ ] **Step 3: Scrivere `js/model/keys.js` e `js/model/names.js`**

Il circolo delle quinte si ricava per calcolo: `fifths` della maggiore di riferimento è `((pc * 7) % 12)` riportato nell'intervallo −5…6, e poi corretto agli estremi per restare fra −7 e 7. L'ortografia di `spellNote` si ricava dalle sette note della scala: se la classe di altezza è nella scala si usa il grado corrispondente, altrimenti si altera il grado più vicino nella direzione dell'armatura (diesis se `fifths >= 0`, bemolli se negativo).

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/keys.test.js test/names.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/model/keys.js js/model/names.js test/ && git commit -m "feat: armature modali e nomi delle note"
```

---

### Task 4: Il documento e le durate

**Files:**
- Create: `js/model/score.js`, `js/model/durations.js`
- Create: `test/score.test.js`, `test/durations.test.js`

**Interfaces:**
- Produces:
  - `createScore({ measures = 16, clef = 'treble', tonicPc = 0, mode = 'ionio', time = [4, 4], bpm = 90, naming = 'it', pickup = null }) -> Score`
  - `Score` è un oggetto semplice, serializzabile in JSON: `{ settings, measures: Measure[] }`; `Measure` è `{ attributes?, pickup?, chords: Chord[], events: Event[] }`; `Event` è `{ kind: 'note'|'rest', midi?, quarters, tiedToNext, forcedAccidental?, raw? }`.
  - **Un solo modo di dire una durata nel documento:** `quarters`, frazione esatta `{ num, den }` in quarti. I codici di VexFlow (`'q'`, `'8'`…) esistono solo al momento di disegnare e di esportare, mai dentro il documento.
  - `measureCapacity(score, measureIndex) -> {num, den}` — la capacità in quarti data la metrica in vigore; per una battuta in levare è quella dichiarata in `pickup`, non quella della metrica.
  - `measureFilled(measure) -> {num, den}`
  - `timeInForceAt(score, measureIndex) -> [number, number]`, `clefInForceAt`, `bpmInForceAt`, `keyInForceAt` — gli attributi si scrivono solo quando cambiano, quindi serve chi li risolve.
  - In `durations.js`: `splitIntoNoteValues(quarters) -> Array<{ value: string, dots: number }>` dove `value` è il codice che VexFlow usa (`'w'`, `'h'`, `'q'`, `'8'`, `'16'`, `'32'`); `quartersOf({ value, dots }) -> {num, den}`, l'inverso; `fillWithRests(quarters) -> Event[]`.

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
// test/score.test.js
test('una partitura nuova ha sedici battute piene di pause', () => {
  const s = createScore();
  assert.equal(s.measures.length, 16);
  assert.deepEqual(measureFilled(s.measures[0]), { num: 4, den: 1 });
  assert.ok(s.measures[0].events.every(e => e.kind === 'rest'));
});

test('gli attributi valgono finché non cambiano', () => {
  const s = createScore({ measures: 4 });
  s.measures[2].attributes = { time: [3, 4] };
  assert.deepEqual(timeInForceAt(s, 1), [4, 4]);
  assert.deepEqual(timeInForceAt(s, 3), [3, 4]);
});

test('la capacità segue la metrica', () => {
  const s = createScore({ time: [6, 8] });
  assert.deepEqual(measureCapacity(s, 0), { num: 3, den: 1 });
});

test('la battuta in levare ha la capacità che si è dichiarata', () => {
  const s = createScore({ time: [4, 4], pickup: { num: 1, den: 1 } });
  assert.deepEqual(measureCapacity(s, 0), { num: 1, den: 1 });
  assert.deepEqual(measureCapacity(s, 1), { num: 4, den: 1 });
});

// test/durations.test.js
test('una durata non esprimibile diventa valori legati', () => {
  assert.deepEqual(splitIntoNoteValues({ num: 5, den: 4 }),
    [{ value: 'q', dots: 0 }, { value: '16', dots: 0 }]);
});

test('il punto vale un valore e mezzo', () => {
  assert.deepEqual(splitIntoNoteValues({ num: 3, den: 2 }),
    [{ value: 'q', dots: 1 }]);
});

test('ogni valore torna indietro uguale', () => {
  for (const v of ['w', 'h', 'q', '8', '16', '32'])
    for (const dots of [0, 1])
      assert.deepEqual(splitIntoNoteValues(quartersOf({ value: v, dots })),
        [{ value: v, dots }]);
});
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/score.test.js test/durations.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare i due moduli**

Le durate si trattano come frazioni esatte, mai in virgola mobile: un confronto fra `0.1 + 0.2` e `0.3` dentro una partitura produce battute che non tornano mai.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/score.test.js test/durations.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/model/ test/ && git commit -m "feat: documento partitura e aritmetica delle durate"
```

---

### Task 5: Comandi, annulla, ripeti

Il cuore dell'impianto: ogni modifica passa di qui, sia quella del dito sia quella della registrazione dal vivo del Piano 2.

**Files:**
- Create: `js/model/commands.js`, `js/model/history.js`
- Create: `test/commands.test.js`, `test/history.test.js`

**Interfaces:**
- Produces:
  - Ogni comando è `{ apply(score) -> Patch, invert(patch) -> Patch }`, costruito da una funzione con nome parlante: `addNote({measure, at, midi, quarters})` (`at` è la posizione in quarti dall'inizio della battuta), `deleteEvent({measure, index})`, `transposeEvent({measure, index, semitones})`, `setDuration({measure, index, value, dots})`, `forceAccidental({measure, index, alter})`, `toggleTie({measure, index})`, `toRest({measure, index})`, `insertMeasure({at})`, `deleteMeasure({at})`, `trimTrailingEmptyMeasures()`, `setTimeSignature({at, time})`, `setClef({at, clef})`, `setKey({tonicPc, mode})`, `setBpm({at, bpm})`, `setPickup({quarters})`, `setChord({measure, at, text})`, `deleteChord({measure, index})`.
  - `History` in `history.js`: `run(command)`, `undo()`, `redo()`, `canUndo()`, `canRedo()`, `beginGroup(label)`, `endGroup()` — il raggruppamento serve perché una registrazione intera si annulli con un colpo solo.

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
// test/commands.test.js
test('ogni comando annullato riporta il documento identico', () => {
  for (const make of allCommandFactories) {       // una per ogni comando
    const s = createScore({ measures: 4 });
    const before = JSON.stringify(s);
    const h = new History(s);
    h.run(make(s));
    assert.notEqual(JSON.stringify(s), before);
    h.undo();
    assert.equal(JSON.stringify(s), before);
  }
});

test('una durata che non entra nella battuta viene troncata, non sfonda', () => {
  const s = createScore({ measures: 1, time: [4, 4] });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: { num: 3, den: 1 }, midi: 60,
                  quarters: { num: 4, den: 1 } }));
  assert.deepEqual(measureFilled(s.measures[0]), { num: 4, den: 1 });
});

test('cambiare metrica ridistribuisce il contenuto, non lo perde', () => {
  const s = createScore({ measures: 2, time: [4, 4] });
  const h = new History(s);
  [60, 62, 64, 65].forEach((midi, i) =>
    h.run(addNote({ measure: 0, at: { num: i, den: 1 }, midi,
                    quarters: { num: 1, den: 1 } })));
  h.run(setTimeSignature({ at: 0, time: [2, 4] }));
  const notes = s.measures.flatMap(m => m.events).filter(e => e.kind === 'note');
  assert.deepEqual(notes.map(n => n.midi), [60, 62, 64, 65]);
});

test('l altezza si ferma agli estremi del MIDI', () => {
  const s = createScore({ measures: 1 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: { num: 0, den: 1 }, midi: 125,
                  quarters: { num: 1, den: 1 } }));
  h.run(transposeEvent({ measure: 0, index: 0, semitones: 12 }));
  assert.equal(s.measures[0].events[0].midi, 127);
});

test('le battute vuote in coda si tolgono in un colpo solo', () => {
  const s = createScore({ measures: 16 });
  const h = new History(s);
  h.run(addNote({ measure: 2, at: { num: 0, den: 1 }, midi: 60,
                  quarters: { num: 1, den: 1 } }));
  h.run(trimTrailingEmptyMeasures());
  assert.equal(s.measures.length, 3);
  h.undo();
  assert.equal(s.measures.length, 16);
});

// test/history.test.js
test('un gruppo si annulla in un colpo solo', () => { /* beginGroup, tre note, endGroup, undo */ });
test('una nuova modifica cancella il ramo da ripetere', () => { /* run, undo, run, canRedo() === false */ });
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/commands.test.js test/history.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `commands.js` e `history.js`**

Il comando non modifica il documento direttamente: produce una modifica descritta, che `History` applica e sa rovesciare. È quello che rende l'annulla esatto invece che approssimativo.

Riempire i vuoti con le pause (`fillWithRests`) fa parte dell'applicazione di ogni comando che tocca gli eventi: una battuta non è mai parzialmente vuota.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/commands.test.js test/history.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/model/ test/ && git commit -m "feat: comandi reversibili, annulla e ripeti"
```

---

### Task 6: Disegno a sistemi

**Files:**
- Create: `js/render/systems.js`
- Modify: `js/render/renderer.js`
- Create: `test/systems.test.js`

**Interfaces:**
- Consumes: `Score`, `timeInForceAt`, `clefInForceAt`, `keyInForceAt`, `splitIntoNoteValues` (Task 4); `spellNote`, `displayName` (Task 3).
- Produces:
  - `layoutSystems(score, { width, measuresPerSystem = 4 }) -> System[]` dove `System` è `{ from, to, height }` — funzione pura, collaudabile senza browser.
  - `renderSystem(container, score, system) -> { svg, boxes }` dove `boxes` è `Array<{ measure, index, x, y, w, h }>`, le posizioni che serviranno al tocco.
  - `renderScore(container, score) -> void` e `invalidate(score, measureIndex) -> number[]` (quali sistemi ridisegnare).

- [ ] **Step 1: Scrivere il collaudo che fallisce**

```javascript
// test/systems.test.js
test('le battute si distribuiscono sui sistemi', () => {
  const s = createScore({ measures: 10 });
  const sys = layoutSystems(s, { width: 1000, measuresPerSystem: 4 });
  assert.equal(sys.length, 3);
  assert.deepEqual(sys[2], { from: 8, to: 9, height: sys[0].height });
});

test('una modifica tocca un sistema solo', () => {
  const s = createScore({ measures: 10 });
  assert.deepEqual(invalidate(s, 5), [1]);
});

test('inserire una battuta invalida da lì in poi', () => {
  const s = createScore({ measures: 10 });
  assert.deepEqual(invalidate(s, 5, { shifts: true }), [1, 2]);
});
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/systems.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `systems.js` e completare `renderer.js`**

`renderSystem` costruisce per ogni battuta uno `Stave` con chiave, armatura e metrica solo quando cambiano, gli `StaveNote` dagli eventi, i punti con `Dot`, le alterazioni con `Accidental`, le travature con `Beam`, le legature di valore con `StaveTie`, le sigle degli accordi con `ChordSymbol`, e formatta con `Formatter`. Le posizioni dei riquadri si leggono dalle note disegnate dopo la formattazione.

Una nota che non entra in un valore solo è già stata spezzata da `splitIntoNoteValues`: qui diventa più `StaveNote` uniti da `StaveTie`.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/systems.test.js`
Expected: PASS

- [ ] **Step 5: Verificare nel browser**

Aprire la pagina con una partitura di prova di dieci battute contenente note, pause, un punto, una legatura di valore e un'alterazione.
Expected: tre righe di pentagramma, nero su bianco, senza sovrapposizioni; le legature attraversano la stanghetta.

- [ ] **Step 6: Commit**

```bash
git add js/render/ test/ && git commit -m "feat: disegno della partitura a sistemi"
```

---

### Task 7: Tocco e selezione

**Files:**
- Create: `js/render/hittest.js`, `js/ui/editor.js`
- Create: `test/hittest.test.js`

**Interfaces:**
- Consumes: `boxes` da `renderSystem` (Task 6), i comandi (Task 5).
- Produces: `hitTest(x, y, boxes, { minTarget = 44 }) -> { measure, index } | null`; `Editor` in `editor.js` con `select(ref)`, `getSelection()`, `onDragPitch(semitones)`.

- [ ] **Step 1: Scrivere il collaudo che fallisce**

```javascript
test('il bersaglio è almeno 44 punti anche se il simbolo è piccolo', () => {
  const boxes = [{ measure: 0, index: 0, x: 100, y: 50, w: 8, h: 12 }];
  assert.deepEqual(hitTest(112, 60, boxes), { measure: 0, index: 0 });
  assert.equal(hitTest(200, 60, boxes), null);
});

test('fra due bersagli sovrapposti vince il più vicino al centro', () => { /* ... */ });
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/hittest.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `hittest.js` e `editor.js`**

`editor.js` ascolta gli eventi di puntatore (`pointerdown`/`move`/`up`, che su iPad coprono il dito), e traduce il trascinamento verticale in `transposeEvent` di un semitono ogni N punti, mostrando il nome della nota mentre si trascina. `touch-action: none` sul contenitore della partitura, altrimenti il trascinamento diventa uno scorrimento della pagina.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/hittest.test.js`
Expected: PASS

- [ ] **Step 5: Verificare sull'iPad**

Toccare una nota la seleziona; trascinandola verso l'alto sale di semitono in semitono e il nome compare; alzando il dito la partitura resta coerente e l'annulla riporta indietro.

- [ ] **Step 6: Commit**

```bash
git add js/render/hittest.js js/ui/editor.js test/ && git commit -m "feat: selezione e trascinamento delle note"
```

---

### Task 8: Bozzetti della barra degli strumenti

La specifica rimanda qui il disegno dell'interfaccia (punto 8). Si guarda prima di scrivere.

**REQUIRED SUB-SKILL:** `frontend-design`

**Files:**
- Create: `docs/superpowers/specs/2026-12-20-barra-strumenti.md` (la disposizione scelta)

- [ ] **Step 1: Preparare due o tre disposizioni alternative della barra**

Comandi da collocare: registra, riproduci, metronomo, BPM, metrica, chiave, tonalità e modo, griglia di quantizzazione, durata, punto, alterazione, legatura, pausa, inserisci, cancella, annulla, ripeti, salva, esporta, impostazioni. Sono tanti: il punto del bozzetto è capire cosa sta sempre in vista e cosa si apre al bisogno.

- [ ] **Step 2: Mostrarle a Manuel e farne scegliere una**

- [ ] **Step 3: Scrivere la disposizione scelta e commit**

---

### Task 9: Barra degli strumenti e modifiche

**Files:**
- Create: `js/ui/toolbar.js`
- Modify: `index.html`, `css/app.css`, `js/ui/editor.js`

**Interfaces:**
- Consumes: tutti i comandi (Task 5), `History`, `Editor` (Task 7), `displayName` (Task 3).
- Produces: `mountToolbar(root, { history, editor, score, onChange }) -> void`

- [ ] **Step 1: Implementare la barra**

Ogni pulsante costruisce un comando e lo passa a `history.run`. Nessun pulsante tocca il documento direttamente: è la regola che tiene in piedi l'annulla. I bersagli sono almeno 44 punti. Annulla e ripeti si disabilitano quando non c'è niente da annullare.

Valori ammessi, respinti all'ingresso: BPM da 40 a 240; metrica con numeratore da 1 a 16 e denominatore 2, 4, 8 o 16. Chiavi: violino, basso, contralto, tenore.

- [ ] **Step 2: Verificare sull'iPad, comando per comando**

Lista da spuntare: durata, punto, alterazione forzata, legatura, trasforma in pausa, inserisci nota, cancella, aggiungi battuta, togli battuta, togli le battute vuote in coda, scrivi e correggi una sigla di accordo, cambia chiave, cambia tonalità e modo (l'armatura cambia da sola), cambia metrica a metà brano, cambia BPM, imposta la battuta in levare, cambia i nomi delle note da italiani a inglesi, annulla e ripeti dopo ciascuno dei precedenti.

- [ ] **Step 3: Commit**

```bash
git add js/ui/ index.html css/ && git commit -m "feat: barra degli strumenti"
```

---

### Task 10: Persistenza

**Files:**
- Create: `js/store.js`, `js/model/serialize.js`
- Create: `test/serialize.test.js`, `test/autosave.test.js`

**Interfaces:**
- Produces:
  - `serialize(score) -> string`, `deserialize(text) -> Score`, `FORMAT_VERSION` in `serialize.js`.
  - `openStore() -> Promise<Store>` con `list()`, `load(id)`, `save(id, score, title)`, `remove(id)`; `autosave({ store, getScore, onError, debounceMs = 1500 })` — lo store arriva da fuori, così il caso "il salvataggio fallisce" si collauda senza browser.

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
test('una partitura sopravvive al giro di andata e ritorno', () => {
  const s = createScore({ measures: 3, tonicPc: 2, mode: 'dorico' });
  /* qualche comando */
  assert.deepEqual(deserialize(serialize(s)), s);
});

test('un documento di una versione futura non viene aperto a metà', () => {
  const text = JSON.stringify({ formatVersion: 999, measures: [] });
  assert.throws(() => deserialize(text), /versione/i);
});

// test/autosave.test.js
test('se il salvataggio fallisce, qualcuno lo viene a sapere', async () => {
  const errors = [];
  const store = { save: () => Promise.reject(new Error('QuotaExceededError')) };
  const save = autosave({ store, getScore: () => createScore(),
                          onError: e => errors.push(e), debounceMs: 0 });
  await save.now();
  assert.equal(errors.length, 1);
});

test('più modifiche ravvicinate producono un salvataggio solo', async () => { /* debounce */ });
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/serialize.test.js test/autosave.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `serialize.js` e `store.js`**

Il salvataggio automatico accorpa le modifiche ravvicinate. **Se IndexedDB non è disponibile o rifiuta la scrittura, l'app lo dice in chiaro** e propone di esportare subito: il silenzio qui vale una mattinata di lavoro persa.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/serialize.test.js test/autosave.test.js`
Expected: PASS

- [ ] **Step 5: Verificare nel browser**

Modificare, ricaricare, ritrovare il lavoro. Poi ripetere in una finestra privata, dove IndexedDB può essere negato: deve comparire l'avviso, non il silenzio.

- [ ] **Step 6: Commit**

```bash
git add js/store.js js/model/serialize.js test/ && git commit -m "feat: salvataggio automatico ed elenco dei brani"
```

---

### Task 11: Esportazione MusicXML

**Files:**
- Create: `js/export/musicxml.js`
- Create: `test/musicxml.test.js`

**Interfaces:**
- Consumes: `Score`, `spellNote`, `keySignatureFor`, `splitIntoNoteValues`.
- Produces: `toMusicXML(score, { title }) -> string`

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
test('l intestazione e gli attributi della prima battuta ci sono', () => {
  const xml = toMusicXML(createScore({ tonicPc: 2, mode: 'dorico', time: [3, 4] }));
  assert.match(xml, /<score-partwise/);
  assert.match(xml, /<fifths>0<\/fifths>/);
  assert.match(xml, /<beats>3<\/beats>/);
  assert.match(xml, /<beat-type>4<\/beat-type>/);
});

test('una nota esce con altezza, durata e tipo', () => { /* pitch/step, alter, octave, duration, type */ });
test('le legature di valore escono come tie e tied', () => { /* ... */ });
test('una partitura vuota produce comunque un documento valido', () => { /* battute di sole pause */ });
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/musicxml.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `toMusicXML`**

`divisions` fisso a 480 per quarto: basta per le terzine di sedicesimi del Piano 2 e tiene tutto intero. Si genera testo, non DOM.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/musicxml.test.js`
Expected: PASS

- [ ] **Step 5: Verificare in MuseScore**

Salvare il risultato in `tmp/prova.musicxml` e aprirlo in MuseScore: armatura, metrica, note, pause e legature devono comparire come nell'app.

- [ ] **Step 6: Commit**

```bash
git add js/export/musicxml.js test/ && git commit -m "feat: esportazione MusicXML"
```

---

### Task 12: Esportazione MIDI

**Files:**
- Create: `js/export/midi.js`
- Create: `test/midi.test.js`

**Interfaces:**
- Produces: `toMidi(score) -> Uint8Array`

- [ ] **Step 1: Scrivere i collaudi che falliscono**

```javascript
test('il file comincia con MThd e contiene una traccia', () => {
  const bytes = toMidi(createScore({ measures: 1 }));
  assert.deepEqual([...bytes.slice(0, 4)], [0x4d, 0x54, 0x68, 0x64]);
  assert.deepEqual([...bytes.slice(14, 18)], [0x4d, 0x54, 0x72, 0x6b]);
});

test('il tempo finisce nel meta evento', () => { /* FF 51 03, microsecondi per quarto da bpm */ });
test('ogni nota ha il suo note on e il suo note off', () => { /* conteggio */ });
test('le note legate diventano una nota sola e lunga', () => { /* ... */ });
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/midi.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `toMidi`**

Formato 0, una traccia, 480 impulsi per quarto come MusicXML. I tempi relativi si scrivono a lunghezza variabile (sette bit per byte, bit alto acceso tranne l'ultimo).

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/midi.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/export/midi.js test/ && git commit -m "feat: esportazione MIDI"
```

---

### Task 13: Condivisione, stampa, pubblicazione

**Files:**
- Create: `js/export/share.js`, `css/print.css`
- Modify: `index.html`, `js/ui/toolbar.js`, `sw.js`
- Create: `test/share.test.js`

**Interfaces:**
- Produces: `shareFile(blob, filename, mime) -> Promise<{ ok: boolean, reason?: string }>`

- [ ] **Step 1: Scrivere il collaudo che fallisce**

```javascript
test('senza condivisione né scaricamento, dice che non ha funzionato', async () => {
  const r = await shareFile(blob, 'x.musicxml', 'application/vnd.recordare.musicxml+xml',
                            { share: undefined, canDownload: false });
  assert.equal(r.ok, false);
  assert.match(r.reason, /condivi/i);
});

test('se l utente annulla il pannello, non è un successo', async () => {
  const share = () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' }));
  const r = await shareFile(blob, 'x.mid', 'audio/midi', { share });
  assert.equal(r.ok, false);
});
```

- [ ] **Step 2: Eseguire e vedere fallire**

Run: `node --test test/share.test.js`
Expected: FAIL

- [ ] **Step 3: Implementare `share.js` e `print.css`**

`shareFile` prova `navigator.canShare({files})` e `navigator.share`, e ripiega sul collegamento con `download` (che funziona in Safari come scheda, non nella PWA installata). Ogni esito diverso dal successo torna indietro e si vede a schermo.

`print.css` nasconde barra, comandi e tutto ciò che non è pentagramma, e impagina i sistemi su foglio senza spezzarli a metà.

- [ ] **Step 4: Eseguire e vedere passare**

Run: `node --test test/share.test.js`
Expected: PASS

- [ ] **Step 5: Aggiornare la cache del service worker**

Run: `node --test test/sw-cache.test.js`
Expected: PASS — se fallisce, mancano i file nuovi nella lista.

- [ ] **Step 6: Provare sull'iPad, installata**

Esportare MusicXML e aprirlo in MuseScore dall'iPad; esportare MIDI; stampare in PDF da "Stampa → Salva come PDF" e controllare che sul foglio ci sia solo la partitura.

- [ ] **Step 7: Commit e pubblicazione**

```bash
git add . && git commit -m "feat: condivisione dei file e foglio di stampa"
git push
```

---

## Da fare

🔵 **Creare il repository su GitHub e accendere Pages** (ramo principale, cartella radice) — serve **prima del Task 1 step 4**: l'iPad non può raggiungere il `localhost` del PC, e senza HTTPS il microfono non parte. Ogni `git push` successivo ripubblica da solo.

Nessuno script SQL: il progetto non ha banche dati.
