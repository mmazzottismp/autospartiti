const MARGINE = 12;
const ALTEZZA_SISTEMA = 140;

let fontPronto = null;

export function attendiFont() {
  if (!fontPronto) fontPronto = document.fonts.ready;
  return fontPronto;
}

export async function renderEmptyStave(container, { clef, keySignature, timeSignature }) {
  await attendiFont();

  const { Renderer, Stave } = window.VexFlow;
  container.textContent = '';

  const larghezza = container.clientWidth || 800;
  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(larghezza, ALTEZZA_SISTEMA);

  const contesto = renderer.getContext();
  const rigo = new Stave(MARGINE, 30, larghezza - MARGINE * 2);
  rigo.addClef(clef);
  if (keySignature) rigo.addKeySignature(keySignature);
  if (timeSignature) rigo.addTimeSignature(timeSignature);
  rigo.setContext(contesto).draw();

  return { renderer, contesto, rigo };
}
