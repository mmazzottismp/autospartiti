# Autospartiti — documento di progetto

Data: 20/12/2026
Stato: in attesa di approvazione

## 1. Che cosa è e perché

Un'applicazione web statica, installabile come PWA sull'iPad, che ascolta dal
microfono (interno o da interfaccia iRig HD 2), riconosce le note di una melodia
a una voce e le scrive su pentagramma mentre vengono suonate o cantate. La
partitura ottenuta è un documento modificabile a dito e si esporta in MusicXML,
MIDI e PDF.

**Il perché:** catturare un'idea musicale nel momento in cui nasce — cantata o
suonata — senza accendere il computer e senza trascriverla a mano, e portarla poi
in MuseScore per finirla.

Questo "perché" decide i casi dubbi: a parità di incertezza vince la **partitura
pulita**, non la fedeltà millimetrica all'esecuzione. Una nota tremolante diventa
una nota sola.

Lo scopo opposto — lo studio, cioè verificare la propria intonazione ed
esercitarsi sui modi — è un possibile sviluppo futuro (punto 11), non di questa
versione. Per non precludersela, il documento conserva anche il dato grezzo
(punto 7.2).

## 2. Obiettivi

1. **Trascrizione monofonica in tempo reale.** Voce, oppure una linea melodica
   di chitarra o pianoforte: una nota alla volta. Le note compaiono sul
   pentagramma mentre si esegue.
2. **Intonazione quantizzata.** La frequenza rilevata viene agganciata alla nota
   cromatica più vicina. Nessuna nota microtonale finisce in partitura.
3. **Tonalità e modo.** Si sceglono la fondamentale (12) e il modo (ionio,
   dorico, frigio, lidio, misolidio, eolio, locrio). Da questa scelta discendono
   le alterazioni in chiave, messe automaticamente, e il nome con cui una nota
   alterata viene scritta (diesis o bemolle).
4. **Tempo, metrica, metronomo.** BPM impostabile, indicazione di tempo
   (4/4, 3/4, 6/8 e altre), metronomo udibile con accento sul primo movimento.
5. **Quantizzazione ritmica.** Griglia selezionabile (1/4, 1/8, 1/16, terzine)
   per allineare gli attacchi, calcolare le durate, inserire le pause nei silenzi
   e le legature di valore dove serve.
6. **Editor completo a dito.** Spostare l'altezza, cambiare durata, alterazione,
   punto, legatura; inserire e cancellare note e pause; aggiungere e togliere
   battute; cambiare chiave, tonalità, metrica e tempo anche a metà brano.
   Annulla e ripeti.
7. **Notazione professionale.** Chiave di violino, basso e do (tenore e
   contralto), alterazioni, pause, legature, stanghette, battute.
8. **Riproduzione.** Si riascolta quello che è stato trascritto, con il
   metronomo o senza. Senza, l'unico modo per accorgersi di un errore di ritmo è
   leggerlo, che è il modo peggiore.
9. **Riconoscimento accordi**, come seconda passata: si suonano gli accordi e le
   sigle (Do, Lam, Sol7...) vengono scritte **sopra il rigo**, non come note sul
   pentagramma.
10. **Esportazione** in MusicXML (per MuseScore), MIDI e PDF.
11. **Nomi delle note a scelta**, italiani (Do Re Mi) o anglosassoni (C D E),
    con effetto su tutta l'interfaccia e sulle sigle degli accordi.
12. **Funziona offline**, installata in home screen, servita da GitHub Pages.

## 3. Non obiettivi

Cose che l'applicazione consapevolmente non fa, almeno in questa versione:

- **Trascrivere accordi sul pentagramma.** La polifonia diventa una sigla sopra
  il rigo, non note simultanee sul rigo. Trascrivere davvero più voci richiede un
  modello di apprendimento automatico (per esempio `@spotify/basic-pitch`) che
  non è pensato per il tempo reale e che su iPad è tutto da verificare.
- **Cantare e riconoscere accordi nello stesso momento.** Sono due catene di
  analisi incompatibili: una cerca una frequenza sola, l'altra un impasto. Si fa
  in due passate (punto 7.10).
- **Correggere l'audio.** "Autotune" qui significa soltanto scrivere la nota
  giusta. Non c'è elaborazione del suono, non c'è ritorno in cuffia corretto.
- **Più voci o più pentagrammi.** Un solo rigo, una sola voce.
- **Importare partiture** esistenti (MusicXML in ingresso).
- **Account, sincronizzazione, server.** Tutto resta sull'iPad.

## 4. Anti obiettivi

Cose che renderebbero il progetto fallito anche se tecnicamente funzionante:

- **Una partitura sporca.** Note fantasma sui respiri, pause spurie, durate
  assurde, trentaduesimi dove c'era un vibrato. Poche note giuste valgono più di
  molte note approssimative: a parità di dubbio, l'applicazione scriva meno.
- **Una correzione che falsa l'esecuzione.** Se è stata cantata una nota fuori
  dalla scala di proposito, deve restare quella nota.
- **Audio che si interrompe o va a scatti** durante la registrazione. È il
  difetto che fa abbandonare l'applicazione al primo uso.
- **Un'interfaccia che mangia la partitura.** Lo schermo dell'iPad deve essere
  occupato soprattutto dal pentagramma.
- **Perdere il lavoro.** Una partitura modificata per mezz'ora che sparisce al
  riavvio dell'app è un difetto grave quanto un errore di trascrizione.

## 5. Vincoli tecnici accertati

Tutti verificati su fonte, non ricordati a memoria.

### Safari e iPadOS

| Vincolo | Conseguenza sul progetto | Fonte |
|---|---|---|
| Il microfono richiede HTTPS | GitHub Pages va bene (HTTPS incluso) | — |
| `getUserMedia` in PWA installata ha una storia accidentata: rotto per anni, e restano segnalazioni di registrazione che parte la prima volta e non riparte alla riapertura | **Rischio numero uno.** Va provato sull'iPad vero all'inizio, non alla fine. Ripiego: usare l'app come scheda di Safari, e riacquisire lo stream su `visibilitychange` | [WebKit 185448](https://bugs.webkit.org/show_bug.cgi?id=185448), [Apple Developer Forums](https://developer.apple.com/forums/thread/797987) |
| Il tocco su "Consenti" nel pannello dei permessi non vale come gesto utente | `AudioContext` e `getUserMedia` vanno agganciati allo **stesso** tocco, senza `await` in mezzo. Lo stream si tiene vivo e si riusa, non si richiede a ogni registrazione | come sopra |
| `enumerateDevices()` non elenca gli ingressi esterni | Niente menu di selezione microfono: si usa l'ingresso attivo di sistema. Con l'iRig collegato, iPadOS lo instrada da solo (**da confermare sull'iPad**) | [WebKit 174833](https://bugs.webkit.org/show_bug.cgi?id=174833) |
| L'attributo `download` è ignorato in modalità standalone | L'esportazione passa da `navigator.share({files})`, che apre il pannello di condivisione nativo | [WebKit 190351](https://bugs.webkit.org/show_bug.cgi?id=190351) |
| `AudioWorklet` è supportato da Safari iOS 14.5 | Si può usare senza ripieghi | [caniuse](https://caniuse.com/mdn-api_audioworklet) |

### Qualità del segnale

Le catene di elaborazione vocale di iOS alterano il segnale in modo che rovina il
rilevamento dell'altezza. Lo stream va chiesto con
`echoCancellation: false, noiseSuppression: false, autoGainControl: false`.

Con l'iRig HD 2 il segnale è di linea e pulito: migliora il rilevamento più di
qualunque algoritmo. Resta però il caso del microfono interno, trattato al
punto 8.4.

### VexFlow

Versione 5.12.0, pubblicata il 17/12/2026. Il file
`build/cjs/vexflow-bravura.js` (1,03 MB) contiene il font Bravura incorporato in
base64 e lo registra da sé con l'API `FontFace`: un solo `<script>`, nessun file
di font esterno, funziona offline.

Conseguenza: i simboli musicali sono disegnati come **testo** in Bravura, non
come tracciati. Convertire l'SVG in PDF dentro l'applicazione richiederebbe di
incorporare il font a mano. Da qui la scelta sul PDF (punto 7).

Accortezza: prima di misurare o disegnare bisogna attendere `document.fonts.ready`,
altrimenti le misure vengono prese con un font sbagliato.

## 6. Le strade considerate

### Da dove si parte

- **A — Su misura sopra VexFlow.** *Scelta.* VexFlow disegna e basta; il
  documento, l'editor, l'annulla, il touch e l'audio sono scritti qui. Più
  codice, ma l'ingresso dal vivo e la correzione a dito diventano due chiamate
  alla stessa funzione invece di due mondi da far convivere.
- **B — Partire da un editor esistente.** Scartata. I due candidati reali:
  [opus-editor](https://github.com/kfxs/opus-editor) è su VexFlow 5 e attivo, ma
  è nato a giugno 2026, ha zero stelle, porta Vite/Tailwind/Playwright ed è
  **AGPL** (pubblicandolo si è tenuti a pubblicare il sorgente);
  [web-musicxml-editor](https://github.com/SymphoniaIO/web-musicxml-editor) è MIT
  ma fermo al 2020, su VexFlow 1, pensato per il mouse. In entrambi i casi si
  eredita un impianto estraneo, non nato per il touch né per l'ingresso dal vivo,
  che è il cuore di questa applicazione.
- **C — Due applicazioni separate** (trascrivo qui, correggo in MuseScore).
  Scartata perché contraddice la richiesta di un editor completo.

### Come si rappresenta la partitura

- **1 — Modello proprio, MusicXML come formato di scambio.** *Scelta.* Il
  documento in memoria è una struttura compatta fatta per essere modificata molte
  volte al secondo. MusicXML, MIDI e PDF sono tre traduttori in uscita.
- **2 — Documento MusicXML nativo.** Scartata: l'esportazione sarebbe gratis, ma
  MusicXML è pensato per scambiare file, non per essere rimaneggiato mentre si
  registra; ogni nota è una decina di nodi XML.

## 7. Impianto tecnico

### 7.1 Struttura e distribuzione

Moduli ES nativi, nessun passo di costruzione, nessun bundler. Si pubblica
copiando la cartella su GitHub Pages.

```
index.html
manifest.webmanifest
sw.js                     service worker, cache-first su tutti i file statici
vendor/vexflow-bravura.js versione 5.12.0, copia locale
js/
  audio/      input.js  pitch-worklet.js  pitch-mpm.js  onset.js
              chroma.js  chords.js  scheduler.js  metronome.js  synth.js
  model/      score.js  commands.js  history.js  quantize.js  keys.js
              names.js
  render/     renderer.js  systems.js  hittest.js
  export/     musicxml.js  midi.js  print.js
  ui/         toolbar.js  editor.js  modes.js
  store.js    persistenza IndexedDB
css/
  app.css  print.css
```

Perché una copia locale di VexFlow invece della CDN: deve funzionare offline e
non deve cambiare sotto i piedi a ogni rilascio (cinque versioni pubblicate nel
solo mese di dicembre 2026).

### 7.2 Catena audio

Un solo `AudioContext`, creato al primo tocco insieme a `getUserMedia`.

```
MediaStream → MediaStreamAudioSourceNode → AudioWorkletNode("pitch-processor")
                                              ↓ port.postMessage
                                     { f0, chiarezza, livello, istante }
                                              ↓
                                   rilevatore di attacchi e note
                                              ↓
                                comando "aggiungi nota" sul documento
```

Il processore tiene un buffer circolare e, ogni intervallo di analisi (circa
10–20 ms), calcola l'altezza su una finestra di 2048–4096 campioni. Il calcolo
sta nel thread audio: il thread principale resta libero per disegnare.

**Rilevamento dell'altezza:** metodo McLeod (MPM) o YIN. Entrambi sono poche
centinaia di righe e vanno copiati dentro il processore (`pitchy` 4.1.0 e
`pitchfinder` 2.3.4 servono da riferimento, non come dipendenze a runtime: un
`AudioWorkletProcessor` non può importare moduli arbitrari con comodità). Quale
dei due si decide misurandoli su registrazioni vere (punto 9).

**Da frequenza a nota:** `midi = 69 + 12 · log2(f0 / 440)`, arrotondato al
semitono. L'aggancio è **cromatico**: una nota fuori dalla scala resta fuori
dalla scala e riceve la sua alterazione. L'aggancio alla scala scelta resta
disponibile come opzione, spenta di default.

**Nome della nota:** il nome (fa diesis o sol bemolle) discende dalla tonalità e
dal modo, non dall'altezza da sola.

**Il dato grezzo si conserva.** Insieme alla nota scritta, ogni evento porta con
sé la frequenza media rilevata, lo **scarto in centesimi** rispetto alla nota
scritta, e gli istanti di attacco e fine **prima** della quantizzazione. Non
serve a questa versione e non si vede da nessuna parte: serve perché la modalità
studio (punto 11) possa nascere senza rifare l'impianto, e perché un difetto di
trascrizione si possa diagnosticare guardando cosa era arrivato davvero.

**Quando una nota comincia e quando finisce.** È la parte che decide se la
partitura è pulita o sporca. Serve:

- soglia su chiarezza e livello, con isteresi (soglia di accensione più alta di
  quella di spegnimento);
- durata minima perché una nota venga scritta (indicativamente 50–80 ms): sotto,
  è un respiro o un fruscio;
- nuova nota quando l'altezza si sposta di oltre ~0,6 semitoni **e resta** là per
  alcuni intervalli consecutivi: così il vibrato e il portamento non generano una
  cascata di note;
- anti obiettivo di riferimento: nel dubbio non scrivere.

### 7.3 Tonalità, modi, armatura di chiave

L'armatura di un modo è quella della sua **maggiore di riferimento**, ottenuta
abbassando la tonica dell'intervallo del modo:

| Modo | Semitoni sotto la tonica | Esempio |
|---|---|---|
| ionio | 0 | Do ionio → armatura di Do |
| dorico | 2 | Re dorico → armatura di Do |
| frigio | 4 | Mi frigio → armatura di Do |
| lidio | 5 | Fa lidio → armatura di Do |
| misolidio | 7 | Sol misolidio → armatura di Do |
| eolio | 9 | La eolio → armatura di Do |
| locrio | 11 | Si locrio → armatura di Do |

VexFlow accetta armature con nomi di tonalità maggiori e minori: si passa sempre
la maggiore di riferimento. Il modo scelto resta nel documento (serve
all'eventuale aggancio alla scala e all'esportazione) ma non cambia il disegno
dell'armatura.

Le armature che richiedono più di sette alterazioni (per esempio Re diesis lidio)
vanno riportate all'equivalente enarmonico.

### 7.4 Ritmo e quantizzazione

Ogni nota rilevata ha un attacco e una fine in secondi dall'inizio della
registrazione. Si convertono in battiti con il BPM, si agganciano alla griglia
scelta (1/4, 1/8, 1/16, terzine di ottavi e di sedicesimi), e da lì si ricavano:

- la durata, espressa come valore di nota (con punto se serve);
- le **pause** nei vuoti fra una nota e la successiva;
- le **legature di valore** quando una durata non è esprimibile con un solo
  valore o attraversa la stanghetta.

Il BPM è impostato dall'utente. Non si deduce dall'esecuzione: dedurlo è un
problema a sé, e sbagliarlo rovina tutta la trascrizione.

Prima della registrazione c'è una **battuta di preparazione** del metronomo
(configurabile a una o due battute), altrimenti la prima nota arriva sempre
storta.

### 7.5 Metronomo

Programmazione a finestra mobile sul clock di `AudioContext`: un timer ogni
25 ms guarda i 100 ms successivi e programma i click con `start(istante)`
esatto. `setInterval` da solo deriva in modo udibile nel giro di una ventina di
secondi.

Il click è un oscillatore con inviluppo molto breve, più acuto sul primo
movimento. In 6/8 e negli altri tempi composti l'accento segue il raggruppamento
ternario.

### 7.6 Il documento e le modifiche

```
Partitura
 ├─ impostazioni (tonalità, modo, nomi delle note, griglia)
 └─ Battute[]
     ├─ attributi (chiave, armatura, metrica, BPM) — solo se cambiano
     ├─ Sigle[]   { posizione in battiti, testo: "Lam7" }
     └─ Eventi[]  { tipo: nota|pausa, midi, durata, punto, legatoAlSuccessivo,
                    alterazioneForzata,
                    grezzo: { hz, centesimi, attaccoSec, fineSec } }
```

Ogni modifica è un **comando** con il suo inverso: `AggiungiNota`,
`CancellaEvento`, `SpostaAltezza`, `CambiaDurata`, `ForzaAlterazione`,
`InserisciBattuta`, `CambiaMetrica`, `CambiaChiave`, `ScriviSigla`,
`CancellaSigla`. Dalla pila dei comandi nascono annulla e ripeti senza lavoro
aggiuntivo. La registrazione dal vivo produce gli stessi comandi del dito: una
sola strada per modificare il documento.

### 7.7 Disegno e impaginazione

Il disegno è una funzione del documento: cambia il documento, si ridisegna. Non
si tocca mai l'SVG a mano.

Un brano può arrivare a un centinaio di battute, quindi **non si ridisegna tutto
a ogni modifica**. La partitura è divisa in **sistemi** (le righe di pentagramma,
quattro battute per riga come punto di partenza, adattato alla larghezza), e
ognuno ha il suo SVG. Una modifica ridisegna il solo sistema che la contiene;
cambia più di un sistema soltanto quando l'operazione sposta le battute
(inserire o togliere una battuta, cambiare la metrica).

Il numero di battute iniziali è scelto prima di registrare, **sedici** di
default. Se il canto prosegue oltre l'ultima battuta, la partitura si allunga da
sola di quattro battute alla volta. Le battute vuote in coda si possono eliminare
in un colpo solo a fine registrazione.

### 7.8 Tocco

I simboli di VexFlow sono piccoli, molto sotto la soglia utile per un dito. Sopra
ogni nota si sovrappone una **zona di tocco invisibile** di almeno 44×44 punti.

- tocco: seleziona;
- trascinamento verticale: cambia l'altezza di un semitono per passo, con il nome
  della nota mostrato mentre si trascina;
- il resto (durata, punto, alterazione, legatura, pausa, inserisci, cancella)
  dalla barra degli strumenti, applicato alla selezione.

Le sigle degli accordi si toccano come le note: tocco per selezionare, e si
scrivono o si correggono da tastiera.

### 7.9 Riproduzione

Si riascolta la partitura, dall'inizio o dalla nota selezionata, con o senza
metronomo, con una barra che segue la nota in esecuzione.

Il suono è **sintetizzato con oscillatori** e un inviluppo breve: non è bello, ma
serve a verificare altezze e durate, e non costa né peso né file da scaricare.
Niente campionamenti.

La programmazione è la stessa del metronomo — finestra mobile sul clock di
`AudioContext` — ed è la ragione per cui metronomo e riproduzione condividono il
programmatore invece di averne due.

### 7.10 Riconoscimento accordi

Catena di analisi distinta, in una **seconda passata**: prima si canta la
melodia, poi si suonano gli accordi mentre la partitura scorre, e le sigle
vengono scritte sopra il rigo nel punto in cui cadono. Cantare e suonare accordi
insieme non si può: una catena cerca una frequenza sola, l'altra un impasto.

Dallo spettro si ricava il cromagramma (l'energia delle dodici classi di
altezza), confrontato per somiglianza del coseno con i profili degli accordi
(maggiore, minore, settima di dominante, minore settima, diminuito, aumentato,
per dodici fondamentali). Vince il profilo più simile; quando nessuno emerge
chiaramente non si scrive nulla, invece di inventare un accordo.

Una sigla è stabile per costruzione: si scrive solo quando lo stesso accordo
resta il migliore per alcuni intervalli consecutivi, e non si riscrive finché non
cambia.

Le sigle si possono anche scrivere e correggere a mano, senza suonare niente.

### 7.11 Esportazione

| Formato | Come | Note |
|---|---|---|
| MusicXML | generato dal documento, `partwise` | È la strada per MuseScore. Le sigle degli accordi escono come elementi `harmony`, quindi arrivano in MuseScore sopra il rigo |
| MIDI | file standard scritto a mano (poche decine di righe) | Un solo canale, una traccia: la sola melodia. Le sigle restano fuori |
| PDF | foglio di stile per la stampa + "Stampa → Salva come PDF" di iPadOS | Evita di incorporare Bravura a mano |

MusicXML e MIDI escono dall'applicazione con `navigator.share({files})`, che apre
il pannello nativo: salva in File, manda a MuseScore, spedisce. L'attributo
`download` non funziona nella PWA installata.

Per il PDF, `print.css` nasconde barra e comandi e lascia solo il pentagramma,
impaginato su foglio.

### 7.12 Decisioni minori, prese qui

*Scelte mie: un costruttore ragionevole le avrebbe decise da sé, ma meglio
metterle nero su bianco.*

- **Registrare su una partitura che ha già note.** A documento vuoto si registra
  dall'inizio. Con una nota selezionata, la registrazione riparte da quella
  battuta e **sovrascrive** da lì in avanti; senza selezione, accoda in fondo.
  In ogni caso è una sola operazione annullabile: un annulla cancella tutta la
  registrazione appena fatta.
- **Battuta in levare.** Ammessa: se la prima nota cade prima del primo
  movimento, la battuta iniziale resta incompleta e la metrica riparte regolare
  dalla seconda.
- **Intervalli ammessi.** BPM da 40 a 240. Metriche con numeratore da 1 a 16 e
  denominatore 2, 4, 8 o 16.
- **Scorrimento.** Durante la registrazione la partitura segue l'ultima nota
  scritta, tenendola nella metà alta dello schermo. Il dito può scorrere
  liberamente; se lo fa, l'inseguimento si sospende e un pulsante riporta al
  punto di scrittura.
- **Aggiornamenti dell'applicazione.** Il service worker scarica la versione
  nuova in sottofondo e la applica alla riapertura successiva, mai mentre si sta
  registrando.
- **Nomi delle note.** Impostazione unica che vale per tutta l'interfaccia e per
  le sigle degli accordi. Valore iniziale: **italiano** (Do Re Mi, `Lam7`).

### 7.13 Persistenza

*Scelta mia, da confermare.* Le partiture si salvano da sole in IndexedDB a ogni
modifica (con un ritardo di accorpamento), e una schermata elenca i brani con
nome e data. Senza questo, chiudere l'app perde il lavoro, che è uno degli anti
obiettivi.

## 8. Aspetto

Bianco e nero, come la carta stampata: sfondo bianco, pentagramma e note
rigorosamente neri. Nessun colore nella partitura. Il colore (uno solo, discreto)
è ammesso soltanto nell'interfaccia: la selezione, il pulsante di registrazione,
l'indicatore del movimento del metronomo.

Barra degli strumenti unica, in alto, con comandi grandi e ben distanziati; tutto
il resto dello schermo è partitura. L'applicazione gira a schermo intero in
standalone, con l'area sicura rispettata.

Il disegno di dettaglio della barra e delle modalità — trascrizione, accordi,
riproduzione, modifica — non è deciso qui: va visto prima di essere scritto, con
dei bozzetti da guardare.

## 9. Rischi, in ordine

1. **Il microfono nella PWA installata.** Se non funziona, l'applicazione si usa
   come scheda di Safari. Da verificare sull'iPad il primo giorno: è un'oretta di
   lavoro e cambia il seguito.
2. **La qualità della trascrizione**, cioè la messa a punto delle soglie di
   attacco e fine nota. È dove si vince o si perde il progetto. Si mette a punto
   su registrazioni vere di Manuel, non a tavolino.
3. **Il metronomo che rientra nel microfono.** Con l'iRig e le cuffie il problema
   non esiste; con il microfono interno il click viene risentito e può generare
   note fantasma. Rimedi: consigliare le cuffie, click breve e filtrato, e
   ignorare i campioni nella manciata di millisecondi attorno a ogni click.
4. **La tenuta dell'editor completo.** È la parte più grossa delle quattro
   (ascolto, notazione, editor, esportazione) e va costruita per gradi, con
   qualcosa di usabile in mano presto.

## 10. Lasciato a chi costruisce

- La scelta finale fra MPM e YIN, e i parametri di finestra e intervallo: si
  decidono misurando, non discutendo.
- I valori esatti delle soglie di chiarezza, livello, durata minima e isteresi:
  punto di partenza ragionevole e poi taratura sul campo.
- La forma precisa dei comandi e della pila di annullamento.
- La disposizione fine della barra degli strumenti (dopo i bozzetti).
- L'ordine di costruzione e la suddivisione in passi: è materia del piano, non di
  questo documento.

## 11. Sviluppi futuri, non in questa versione

Scritti qui perché l'impianto non li debba precludere, non perché si facciano.

- **Modalità studio.** Mostrare quanto si è stati intonati e a ritmo, invece di
  limarlo via: lo scarto in centesimi nota per nota, lo scostamento dal movimento
  del metronomo, esercizi sui modi. Il dato grezzo che il documento già conserva
  (punto 7.2) è tutto quello che serve.
- **Trascrizione polifonica vera**, con `@spotify/basic-pitch` sulla
  registrazione a fine esecuzione, se un giorno si dimostrerà sostenibile su
  iPad.
- **Importare MusicXML**, per riaprire nell'app quello che si è finito altrove.
- **Più voci o più righi.**
