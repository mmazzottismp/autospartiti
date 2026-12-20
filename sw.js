const CACHE = 'autospartiti-d48e1d5d7344';
const FILE = [
  './',
  './css/app.css',
  './index.html',
  './js/app.js',
  './js/export/midi.js',
  './js/export/musicxml.js',
  './js/model/commands.js',
  './js/model/durations.js',
  './js/model/history.js',
  './js/model/keys.js',
  './js/model/names.js',
  './js/model/score.js',
  './js/model/serialize.js',
  './js/render/hittest.js',
  './js/render/renderer.js',
  './js/render/systems.js',
  './js/store.js',
  './js/ui/editor.js',
  './manifest.webmanifest',
  './vendor/vexflow-bravura.js'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILE)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nomi) =>
      Promise.all(nomi.filter((n) => n !== CACHE).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    caches.match(evento.request).then((trovato) => trovato || fetch(evento.request))
  );
});
