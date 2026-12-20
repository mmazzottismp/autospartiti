const LARGHEZZA_MINIMA_BATTUTA = 220;
const ALTEZZA_SISTEMA = 130;

export function layoutSystems(score, { width, measuresPerSystem = 4 } = {}) {
  const perRiga = Math.max(1, Math.min(
    measuresPerSystem,
    Math.floor(width / LARGHEZZA_MINIMA_BATTUTA) || 1
  ));

  const sistemi = [];
  for (let from = 0; from < score.measures.length; from += perRiga) {
    sistemi.push({
      from,
      to: Math.min(from + perRiga - 1, score.measures.length - 1),
      height: ALTEZZA_SISTEMA
    });
  }
  return sistemi;
}

export function invalidate(systems, measureIndex, { shifts = false } = {}) {
  const primo = systems.findIndex((s) => measureIndex >= s.from && measureIndex <= s.to);
  if (primo < 0) return [];
  if (!shifts) return [primo];
  return systems.map((_, i) => i).filter((i) => i >= primo);
}
