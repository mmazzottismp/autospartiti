import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareFile } from '../js/export/share.js';

const contenuto = new Uint8Array([1, 2, 3]);
const MIME = 'application/vnd.recordare.musicxml+xml';

test('senza condivisione né scaricamento, dice che non ha funzionato', async () => {
  const esito = await shareFile(contenuto, 'x.musicxml', MIME, { share: undefined, canDownload: false });
  assert.equal(esito.ok, false);
  assert.match(esito.reason, /condivi/i);
});

test('se l utente annulla il pannello, non è un successo', async () => {
  const share = () => Promise.reject(Object.assign(new Error('annullato'), { name: 'AbortError' }));
  const esito = await shareFile(contenuto, 'x.mid', 'audio/midi', { share, canDownload: false });
  assert.equal(esito.ok, false);
  assert.match(esito.reason, /annullat/i);
});

test('quando la condivisione riesce, lo dice e passa il file giusto', async () => {
  const visti = [];
  const share = (dati) => { visti.push(dati); return Promise.resolve(); };
  const esito = await shareFile(contenuto, 'brano.musicxml', MIME, { share, canDownload: false });

  assert.equal(esito.ok, true);
  assert.equal(visti.length, 1);
  assert.equal(visti[0].files[0].name, 'brano.musicxml');
  assert.equal(visti[0].files[0].type, MIME);
});

test('se la condivisione si rompe si ripiega sullo scaricamento', async () => {
  const scaricati = [];
  const share = () => Promise.reject(new Error('non supportato'));
  const esito = await shareFile(contenuto, 'x.mid', 'audio/midi', {
    share,
    canDownload: true,
    download: (blob, nome) => scaricati.push(nome)
  });

  assert.equal(esito.ok, true);
  assert.deepEqual(scaricati, ['x.mid']);
});

test('se il browser dice che non può condividere quel file, non ci prova nemmeno', async () => {
  let chiamata = false;
  const esito = await shareFile(contenuto, 'x.mid', 'audio/midi', {
    canShare: () => false,
    share: () => { chiamata = true; return Promise.resolve(); },
    canDownload: false
  });

  assert.equal(chiamata, false);
  assert.equal(esito.ok, false);
});
