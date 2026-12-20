const BERSAGLIO_MINIMO = 44;

function zona(riquadro, minTarget) {
  const cx = riquadro.x + riquadro.w / 2;
  const cy = riquadro.y + riquadro.h / 2;
  const larghezza = Math.max(riquadro.w, minTarget);
  const altezza = Math.max(riquadro.h, minTarget);
  return { cx, cy, mezzaLarghezza: larghezza / 2, mezzaAltezza: altezza / 2 };
}

export function hitTest(x, y, boxes, { minTarget = BERSAGLIO_MINIMO } = {}) {
  let migliore = null;
  let distanzaMigliore = Infinity;

  for (const riquadro of boxes) {
    const { cx, cy, mezzaLarghezza, mezzaAltezza } = zona(riquadro, minTarget);
    if (Math.abs(x - cx) > mezzaLarghezza || Math.abs(y - cy) > mezzaAltezza) continue;

    const distanza = (x - cx) ** 2 + (y - cy) ** 2;
    if (distanza < distanzaMigliore) {
      distanzaMigliore = distanza;
      migliore = { measure: riquadro.measure, index: riquadro.index };
    }
  }
  return migliore;
}
