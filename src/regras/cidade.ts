import type { Parada } from '../dados/tipos.ts';
import limite from './limite.json' with { type: 'json' };
import { distancia, type Lugar } from './perto.ts';

/** Divisa do município, [lng, lat]. */
export const LIMITE = limite as [number, number][];
export const CENTRO: Lugar & { nome: string } = { nome: 'Centro (Praça Dante Alighieri)', lat: -29.168, lng: -51.1794 };
/** Até onde uma parada ainda serve a um lugar. */
const ALCANCE = 2000;

export function noMunicipio({ lat, lng }: Lugar): boolean {
  let d = false;
  for (let i = 0, j = LIMITE.length - 1; i < LIMITE.length; j = i++) {
    const [xi, yi] = LIMITE[i]!, [xj, yj] = LIMITE[j]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}
/** Cidade e distritos com ônibus: perto de alguma parada. O município vai até a divisa com São Marcos, onde não há linha (Juliano, 31/12/2026). */
export const atendido = (l: Lugar, paradas: Parada[]) => paradas.some((q) => Math.abs(q.lat - l.lat) < 0.02 && distancia(q, l) <= ALCANCE);
/** Caixa das paradas com folga de ~2 km: o mapa não sai daqui. [oeste, sul, leste, norte] */
export function caixaDaCidade(paradas: Lugar[]): [number, number, number, number] {
  const x = paradas.map((q) => q.lng), y = paradas.map((q) => q.lat);
  return [Math.min(...x) - 0.02, Math.min(...y) - 0.018, Math.max(...x) + 0.02, Math.max(...y) + 0.018];
}
/** Limite usado por todos os mapas do app; preenchido quando os horários chegam. */
export const mapaPreso: { caixa?: [number, number, number, number] } = {};
