import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore } from '../js/model/score.js';
import { frac } from '../js/model/durations.js';
import { History } from '../js/model/history.js';
import { addNote, toggleTie, setChord, forceAccidental, setTimeSignature } from '../js/model/commands.js';
import { toMusicXML, DIVISIONS } from '../js/export/musicxml.js';

const q = (n, d = 1) => frac(n, d);

test('l intestazione e gli attributi della prima battuta ci sono', () => {
  const xml = toMusicXML(createScore({ tonicPc: 2, mode: 'dorico', time: [3, 4] }));
  assert.match(xml, /<score-partwise/);
  assert.match(xml, /<divisions>480<\/divisions>/);
  assert.match(xml, /<fifths>0<\/fifths>/);
  assert.match(xml, /<mode>dorian<\/mode>/);
  assert.match(xml, /<beats>3<\/beats>/);
  assert.match(xml, /<beat-type>4<\/beat-type>/);
  assert.match(xml, /<sign>G<\/sign>/);
});

test('ogni chiave ha il suo segno e la sua riga', () => {
  assert.match(toMusicXML(createScore({ clef: 'bass' })), /<sign>F<\/sign>\s*<line>4<\/line>/);
  assert.match(toMusicXML(createScore({ clef: 'alto' })), /<sign>C<\/sign>\s*<line>3<\/line>/);
  assert.match(toMusicXML(createScore({ clef: 'tenor' })), /<sign>C<\/sign>\s*<line>4<\/line>/);
});

test('una nota esce con altezza, durata e tipo', () => {
  const s = createScore({ measures: 1 });
  new History(s).run(addNote({ measure: 0, at: q(0), midi: 62, quarters: q(3, 2) }));
  const xml = toMusicXML(s);
  assert.match(xml, /<step>D<\/step>/);
  assert.match(xml, /<octave>4<\/octave>/);
  assert.match(xml, new RegExp(`<duration>${DIVISIONS * 1.5}</duration>`));
  assert.match(xml, /<type>quarter<\/type>/);
  assert.match(xml, /<dot\/>/);
});

test('le pause escono come pause', () => {
  const xml = toMusicXML(createScore({ measures: 1 }));
  assert.match(xml, /<note>\s*<rest\/>/);
  assert.match(xml, /<type>whole<\/type>/);
});

test('le legature di valore escono come tie e tied', () => {
  const s = createScore({ measures: 2 });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(3), midi: 60, quarters: q(1) }));
  h.run(toggleTie({ measure: 0, index: 1 }));
  h.run(addNote({ measure: 1, at: q(0), midi: 60, quarters: q(1) }));
  const xml = toMusicXML(s);
  assert.match(xml, /<tie type="start"\/>/);
  assert.match(xml, /<tied type="start"\/>/);
  assert.match(xml, /<tie type="stop"\/>/);
  assert.match(xml, /<tied type="stop"\/>/);
});

test('l alterazione forzata esce come alter e come accidental', () => {
  const s = createScore({ measures: 1, tonicPc: 2, mode: 'dorico' });
  const h = new History(s);
  h.run(addNote({ measure: 0, at: q(0), midi: 70, quarters: q(1) }));
  h.run(forceAccidental({ measure: 0, index: 0, alter: -1 }));
  const xml = toMusicXML(s);
  assert.match(xml, /<step>B<\/step>\s*<alter>-1<\/alter>/);
  assert.match(xml, /<accidental>flat<\/accidental>/);
});

test('una sigla riconosciuta esce come harmony', () => {
  const s = createScore({ measures: 1 });
  new History(s).run(setChord({ measure: 0, at: q(0), text: 'Lam7' }));
  const xml = toMusicXML(s);
  assert.match(xml, /<harmony>/);
  assert.match(xml, /<root-step>A<\/root-step>/);
  assert.match(xml, /<kind[^>]*>minor-seventh<\/kind>/);
});

test('una sigla che non si capisce non si perde: esce come testo', () => {
  const s = createScore({ measures: 1 });
  new History(s).run(setChord({ measure: 0, at: q(0), text: 'qualcosa' }));
  const xml = toMusicXML(s);
  assert.match(xml, /<words>qualcosa<\/words>/);
});

test('il cambio di metrica a metà brano esce nella battuta giusta', () => {
  const s = createScore({ measures: 4, time: [4, 4] });
  new History(s).run(setTimeSignature({ at: 2, time: [3, 4] }));
  const battute = toMusicXML(s).split('<measure ');
  assert.ok(!battute[2].includes('<beats>3</beats>'));
  assert.ok(battute[3].includes('<beats>3</beats>'));
});

test('una partitura vuota produce comunque un documento valido', () => {
  const xml = toMusicXML(createScore({ measures: 2 }));
  assert.match(xml, /<\/score-partwise>\s*$/);
  assert.equal((xml.match(/<measure /g) || []).length, 2);
});

test('il titolo e i caratteri speciali non rompono il file', () => {
  const s = createScore({ measures: 1 });
  s.settings.title = 'Prova & "virgolette" <strane>';
  const xml = toMusicXML(s);
  assert.match(xml, /Prova &amp; &quot;virgolette&quot; &lt;strane&gt;/);
});
