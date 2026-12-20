# Esito del banco di prova

Da riempire sull'iPad. Ogni riga: cosa è successo davvero, non cosa doveva succedere.

- **Data:**
- **Versione iPadOS:**
- **Modello iPad:**

| # | Prova | Esito | Note |
|---|---|---|---|
| 1 | In **Safari**, concesso il microfono, il livello si muove parlando | | |
| 2 | **Aggiunta a Home**, aperta dall'icona, il microfono funziona | | |
| 3 | **Chiusa dal selettore e riaperta**, il microfono funziona ancora | | |
| 4 | Con l'**iRig HD 2** collegato: il segnale cambia; cosa compare in "Ingressi" | | |
| 5 | **Condivisione del file** di prova | | |
| 6 | In **modalità aereo** l'app si apre lo stesso | | |

**Frequenza letta cantando una nota tenuta:** ... Hz (una voce maschile sta fra 85 e 180 Hz)

**Campionamento riportato:** ... Hz

## Conseguenze

Se la prova 3 fallisce, il Piano 2 deve prevedere la riacquisizione dello stream al rientro in primo piano (`visibilitychange`), e l'installazione in home screen potrebbe non essere la strada: si lavora come scheda di Safari.

Se la prova 4 non mostra l'iRig fra gli ingressi ma il segnale cambia lo stesso, è il comportamento atteso: iPadOS instrada a livello di sistema e Safari non elenca gli ingressi esterni.
