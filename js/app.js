import { renderEmptyStave } from './render/renderer.js';

const partitura = document.getElementById('partitura');

renderEmptyStave(partitura, { clef: 'treble', keySignature: 'C', timeSignature: '4/4' });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
