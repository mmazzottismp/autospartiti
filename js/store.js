import { serialize, deserialize } from './model/serialize.js';

const DB = 'autospartiti';
const DEPOSITO = 'partiture';

function richiesta(req) {
  return new Promise((risolvi, rifiuta) => {
    req.onsuccess = () => risolvi(req.result);
    req.onerror = () => rifiuta(req.error);
  });
}

export function openStore() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error(
      'Questo browser non mette a disposizione uno spazio dove salvare: esporta il lavoro prima di chiudere.'
    ));
  }

  const apertura = indexedDB.open(DB, 1);
  apertura.onupgradeneeded = () => {
    apertura.result.createObjectStore(DEPOSITO, { keyPath: 'id' });
  };

  return richiesta(apertura).then((db) => ({
    list() {
      const t = db.transaction(DEPOSITO, 'readonly');
      return richiesta(t.objectStore(DEPOSITO).getAll())
        .then((righe) => righe
          .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
          .sort((a, b) => b.updatedAt - a.updatedAt));
    },

    load(id) {
      const t = db.transaction(DEPOSITO, 'readonly');
      return richiesta(t.objectStore(DEPOSITO).get(id))
        .then((riga) => (riga ? deserialize(riga.body) : null));
    },

    save(id, score, title) {
      const t = db.transaction(DEPOSITO, 'readwrite');
      const riga = { id, title, updatedAt: Date.now(), body: serialize(score) };
      const fatto = richiesta(t.objectStore(DEPOSITO).put(riga));
      return fatto.then(() => new Promise((risolvi, rifiuta) => {
        t.oncomplete = () => risolvi(riga);
        t.onerror = () => rifiuta(t.error);
        t.onabort = () => rifiuta(t.error || new Error('Salvataggio interrotto.'));
      }));
    },

    remove(id) {
      const t = db.transaction(DEPOSITO, 'readwrite');
      return richiesta(t.objectStore(DEPOSITO).delete(id));
    }
  }));
}

export function autosave({ store, getScore, getTitle, id = 'corrente', onError, onSaved, debounceMs = 1500 }) {
  let attesa = null;
  let inCorso = Promise.resolve();

  const salvaOra = () => {
    if (attesa) {
      clearTimeout(attesa);
      attesa = null;
    }
    inCorso = inCorso
      .then(() => store.save(id, getScore(), getTitle ? getTitle() : ''))
      .then((riga) => {
        if (onSaved) onSaved(riga);
      })
      .catch((errore) => {
        if (onError) onError(errore);
        else throw errore;
      });
    return inCorso;
  };

  return {
    schedule() {
      if (attesa) clearTimeout(attesa);
      attesa = setTimeout(salvaOra, debounceMs);
    },
    now: salvaOra,
    dispose() {
      if (attesa) clearTimeout(attesa);
      attesa = null;
    }
  };
}
