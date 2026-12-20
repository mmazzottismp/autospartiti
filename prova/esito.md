# Esito del banco di prova

- **Data:** 20/12/2026
- **Riferito da:** Manuel, dopo le prove sul suo iPad
- **Indirizzo provato:** https://mmazzottismp.github.io/autospartiti/prova/

| # | Prova | Esito |
|---|---|---|
| 1 | In **Safari**, concesso il microfono, il livello si muove parlando | riuscita |
| 2 | **Aggiunta a Home**, aperta dall'icona, il microfono funziona | riuscita |
| 3 | **Chiusa dal selettore e riaperta**, il microfono funziona ancora | riuscita |
| 4 | Con l'**iRig HD 2** collegato: il segnale cambia | riuscita |
| 5 | **Condivisione del file** di prova | riuscita |
| 6 | In **modalità aereo** l'app si apre lo stesso | riuscita |

Versione di iPadOS, modello dell'iPad, frequenza letta e contenuto della riga
"Ingressi": non riportati. Se un giorno qualcosa smette di funzionare, la prima
cosa da fare è rifare questo giro e annotarli, perché senza non si sa da quale
versione siamo partiti.

## Conseguenze sul progetto

**La PWA installata regge il microfono, riaperture comprese.** È il contrario di
quello che lasciavano temere le segnalazioni su WebKit, e cambia il Piano 2 in
meglio:

- l'ascolto dal vivo si progetta per l'app installata in home screen, non per la
  scheda di Safari;
- resta comunque sensato riacquisire lo stream al rientro in primo piano
  (`visibilitychange`), perché costa poco ed è l'unica difesa se un
  aggiornamento di iPadOS cambia le carte in tavola;
- la condivisione dei file funziona, quindi l'esportazione dall'app installata
  passa da `navigator.share` come previsto.

**L'iRig HD 2 fa arrivare il segnale.** L'app non deve offrire nessun menu di
selezione dell'ingresso: usa quello attivo di sistema, che è il comportamento
già previsto.
