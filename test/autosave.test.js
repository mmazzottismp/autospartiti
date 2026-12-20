import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
import { autosave } from '../js/store.js';

function negozioFinto({ fallisce = false } = {}) {
  const salvataggi = [];
  return {
    salvataggi,
    save(id, score, title) {
      if (fallisce) return Promise.reject(new Error('QuotaExceededError'));
      salvataggi.push({ id, title });
      return Promise.resolve();
    }
  };
}

test('se il salvataggio fallisce, qualcuno lo viene a sapere', async () => {
  const errori = [];
  const salva = autosave({
    store: negozioFinto({ fallisce: true }),
    getScore: () => createScore(),
    onError: (e) => errori.push(e),
    debounceMs: 0
  });

  await salva.now();
  assert.equal(errori.length, 1);
  assert.match(errori[0].message, /Quota/);
});

test('più modifiche ravvicinate producono un salvataggio solo', async () => {
  const store = negozioFinto();
  const salva = autosave({ store, getScore: () => createScore(), debounceMs: 20 });

  salva.schedule();
  salva.schedule();
  salva.schedule();
  await new Promise((r) => setTimeout(r, 60));

  assert.equal(store.salvataggi.length, 1);
  salva.dispose();
});

test('un salvataggio in attesa non si perde se si chiude subito', async () => {
  const store = negozioFinto();
  const salva = autosave({ store, getScore: () => createScore(), debounceMs: 5000 });

  salva.schedule();
  await salva.now();

  assert.equal(store.salvataggi.length, 1);
  salva.dispose();
});
