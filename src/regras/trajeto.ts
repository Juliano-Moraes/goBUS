import type { Lugar } from './perto.ts';
export type Coord = [number, number]; // [lng, lat]

/** Decodifica o desenho da linha (formato "polyline" do Google). */
export function decodificar(s: string): Coord[] {
  const r: Coord[] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < s.length) for (const k of [0, 1]) {
    let sh = 0, v = 0, c: number;
    do { c = s.charCodeAt(i++) - 63; v |= (c & 31) << sh; sh += 5; } while (c >= 32);
    const d = v & 1 ? ~(v >> 1) : v >> 1;
    if (k) { lng += d; r.push([lng / 1e5, lat / 1e5]); } else lat += d;
  }
  return r;
}
/** Pedaço do trajeto entre duas paradas. `pontos`: paradas intermediárias, usadas se o desenho não servir. */
export function recorte(coords: Coord[], de: Lugar, ate: Lugar, pontos: Lugar[]): Coord[] {
  const d = (c: Coord, l: Lugar) => (c[0] - l.lng) ** 2 + (c[1] - l.lat) ** 2, reto = pontos.map((q): Coord => [q.lng, q.lat]);
  if (coords.length < 2) return reto;
  let melhor = Infinity, res = reto, a = 0;
  coords.forEach((c, j) => { // melhor par (a antes de j): vale também para linha que passa duas vezes no mesmo lugar
    if (d(c, de) < d(coords[a]!, de)) a = j;
    const n = d(coords[a]!, de) + d(c, ate) + (j - a) * 1e-12;
    if (j > a && n < melhor) { melhor = n; res = coords.slice(a, j + 1); }
  });
  return melhor < 2 * 0.003 ** 2 ? res : reto;
}
