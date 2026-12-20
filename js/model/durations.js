const VALORI = { w: 4, h: 2, q: 1, '8': 0.5, '16': 0.25, '32': 0.125 };

function mcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function frac(num, den = 1) {
  if (den === 0) throw new Error('denominatore nullo');
  if (den < 0) [num, den] = [-num, -den];
  const d = mcd(num, den);
  return { num: num / d, den: den / d };
}

export function add(a, b) {
  return frac(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function sub(a, b) {
  return frac(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mul(a, b) {
  return frac(a.num * b.num, a.den * b.den);
}

export function cmp(a, b) {
  const sinistra = a.num * b.den;
  const destra = b.num * a.den;
  return sinistra < destra ? -1 : sinistra > destra ? 1 : 0;
}

export function isZero(a) {
  return a.num === 0;
}

export function quartersOf({ value, dots = 0 }) {
  if (!(value in VALORI)) throw new Error(`valore sconosciuto: ${value}`);
  let q = frac(Math.round(VALORI[value] * 8), 8);
  if (dots === 1) q = mul(q, frac(3, 2));
  if (dots === 2) q = mul(q, frac(7, 4));
  return q;
}

const CANDIDATI = Object.keys(VALORI)
  .flatMap((value) => [{ value, dots: 1 }, { value, dots: 0 }])
  .map((v) => ({ ...v, quarters: quartersOf(v) }))
  .sort((a, b) => cmp(b.quarters, a.quarters));

export function splitIntoNoteValues(quarters) {
  const pezzi = [];
  let resto = frac(quarters.num, quarters.den);

  while (!isZero(resto)) {
    const scelto = CANDIDATI.find((c) => cmp(c.quarters, resto) <= 0);
    if (!scelto) throw new Error(`durata non rappresentabile: ${resto.num}/${resto.den}`);
    pezzi.push({ value: scelto.value, dots: scelto.dots });
    resto = sub(resto, scelto.quarters);
  }
  return pezzi;
}

export function fillWithRests(quarters) {
  return splitIntoNoteValues(quarters).map((v) => ({
    kind: 'rest',
    quarters: quartersOf(v)
  }));
}
