# Lezioni imparate su Autospartiti

Trappole verificate sul campo. Si aggiunge una voce ogni volta che un difetto
aveva una causa destinata a ripresentarsi.

### VexFlow centra le pause nella battuta
**Sintomo**: due pause di seguito si disegnano una sopra l'altra, illeggibili.
**Causa**: la pausa di semibreve (e in parte quella di minima) viene posizionata
al centro della battuta per convenzione tipografica, non alla sua posizione
ritmica. Due pause adiacenti finiscono quindi nello stesso punto.
**Regola**: le pause consecutive dentro una battuta si fondono sempre in una
sola prima di disegnare (`fondiPause` in `commands.js`). Quello che resta
separato dopo la fusione è separato per forza, perché la somma non si scrive con
un valore solo (3,5 quarti = minima col punto + croma).
**Verifica**: il collaudo `due pause di seguito non restano mai separate senza
motivo` in `test/invariante.test.js` controlla che due pause adiacenti non
abbiano mai una somma esprimibile con un valore solo.

### Un attributo che vale "da qui in avanti" non può sparire con la sua battuta
**Sintomo**: una battuta contiene 2 quarti dove la sua metrica ne vuole 3, e
nessuno se ne accorge finché non si guarda il disegno.
**Causa**: gli attributi (chiave, armatura, metrica, tempo) si scrivono solo
dove cambiano e valgono fino al cambio successivo. Cancellando la battuta che
porta il cambio, le battute seguenti ereditano l'attributo di prima e il loro
contenuto non torna più con la capacità.
**Regola**: ogni comando che toglie o sposta una battuta deve travasare i suoi
attributi nella battuta che ne prende il posto, dando la precedenza a quelli che
la battuta erede ha già di suo.
**Verifica**: il collaudo `mille sequenze di comandi a caso non sfondano mai una
battuta` genera sequenze casuali deterministiche e controlla dopo ogni comando
che contenuto e capacità coincidano in tutte le battute.

### Le sequenze a caso trovano quello che i collaudi scritti a mano non vedono
**Sintomo**: due difetti di corruzione del documento sfuggiti a 93 collaudi
mirati, trovati da un utente al primo uso vero.
**Causa**: i collaudi scritti a mano provano i casi a cui si è pensato. La
corruzione nasce dalle combinazioni a cui non si è pensato — qui "cambia metrica
alla battuta 2, poi cancella la battuta 1".
**Regola**: dove esiste un invariante dichiarabile in una riga (qui: ogni battuta
è piena esattamente quanto la sua capacità), si scrive un collaudo che spara
sequenze di comandi a caso e lo verifica dopo ognuno. Il generatore è
deterministico: un collaudo che fallisce a caso non si ripara.
**Verifica**: `test/invariante.test.js`, 40 semi per 25 comandi ciascuno.

### `Object.assign` non copia sopra una proprietà di sola lettura
**Sintomo**: dopo un cambio di impaginazione la vista restava vecchia, i
riquadri del tocco non corrispondevano più alle note, e in console compariva
`Cannot set property boxes of #<Object> which has only a getter`.
**Causa**: la vista aveva `boxes` come getter calcolato; `Object.assign` ci
scrive sopra e lancia. L'eccezione partiva *dopo* la modifica al documento,
quindi il difetto sembrava funzionare.
**Regola**: niente getter sugli oggetti di stato che vengono rimpiazzati in
blocco. `boxes` è un campo normale, ricalcolato da `aggiornaRiquadri`.
**Verifica**: dopo un comando che cambia l'impaginazione, console pulita e
`view.boxes.length` coerente col numero di eventi disegnati.

### L'alterazione forzata deve riscrivere la lettera, non il simbolo
**Sintomo**: forzare il bemolle su un La diesis dava La bemolle, cioè un'altra
altezza.
**Causa**: il simbolo veniva cambiato lasciando la lettera decisa dalla
tonalità.
**Regola**: `respellWith(midi, alter)` ricava la lettera da `midi - alter` e
torna `null` quando quella scrittura non esiste (servirebbe un doppio bemolle).
**Verifica**: collaudi in `test/keys.test.js` su Si bemolle 4, Si diesis 3 e sul
caso impossibile.

### La larghezza da dare al formattatore non è quella della battuta
**Sintomo**: nella prima battuta di ogni riga l'ultimo simbolo (una pausa di
croma, nel caso trovato) finiva oltre la stanghetta e si disegnava sopra la
prima nota della battuta seguente.
**Causa**: a `Formatter.format` veniva passata la larghezza del rigo, ma chiave,
armatura e metrica occupano la parte iniziale e le note hanno a disposizione
solo quello che resta. Nelle battute senza quei simboli non si vedeva niente:
il difetto compariva solo a inizio sistema.
**Regola**: la larghezza utile si chiede al rigo, `getNoteEndX() -
getNoteStartX()`, mai `larghezza` della battuta.
**Verifica**: a video, confrontando per ogni coppia di battute consecutive dello
stesso sistema il bordo destro dei riquadri della prima con il bordo sinistro
della seconda: non si devono mai accavallare.

### I collaudi sull'invariante non vedono i difetti di disegno
**Sintomo**: un difetto segnalato dall'utente al primo sguardo, invisibile a 96
collaudi e a un collaudo a sequenze casuali.
**Causa**: l'invariante del documento (ogni battuta piena quanto la sua
capacità) era rispettato: il documento era giusto, era il disegno a sbagliare
posizione. Due categorie diverse di difetto, due categorie diverse di collaudo.
**Regola**: dopo ogni modifica al disegno si guarda la partitura a video, e dove
si può si misura — le posizioni dei riquadri sono numeri, e un accavallamento si
conta invece di guardarlo.
**Verifica**: il controllo degli sconfinamenti fra battute consecutive, da
rifare a ogni modifica del formattatore.
