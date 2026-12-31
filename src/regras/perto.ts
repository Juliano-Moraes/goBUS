import type { Parada } from '../dados/tipos.ts';

export interface Lugar { lat: number; lng: number }
/** Metros em linha reta. */
export function distancia(a: Lugar, b: Lugar): number {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6_371_000;
}
/** A pé: linha reta × 1,3, a 75 m por minuto. */
export const aPe = (metros: number) => ({ metros: Math.round((metros * 1.3) / 10) * 10, minutos: Math.max(1, Math.ceil((metros * 1.3) / 75)) });

export type Situacao = 'da' | 'corra' | 'nao';
export const minutosAte = (hora: Date, agora: Date) => Math.max(0, Math.floor((hora.getTime() - agora.getTime()) / 60_000));
export function situacao(minutosDoOnibus: number, minutosAPe: number): Situacao {
  const folga = minutosDoOnibus - minutosAPe;
  return folga < 0 ? 'nao' : folga < 2 ? 'corra' : 'da';
}

/** Metros em volta da pessoa ou do lugar escolhido (Juliano, 31/12: era 300). */
export const RAIO = 500;
export interface ParadaPerto { parada: Parada; metros: number }
/** Até `max` paradas no raio que tenham ônibus. Sem nenhuma, as 3 mais próximas com ônibus (`longe`). */
export function paradasPerto(paradas: Parada[], eu: Lugar, temOnibus: (id: string) => boolean, raio = RAIO, max = 5): { lista: ParadaPerto[]; longe: boolean } {
  const lista: ParadaPerto[] = [];
  for (const x of paradas.map((parada) => ({ parada, metros: distancia(eu, parada) })).sort((a, b) => a.metros - b.metros)) {
    if (x.metros > raio && lista.length && lista[0]!.metros <= raio) break;
    if (temOnibus(x.parada.id)) lista.push(x);
    if (lista.length === (lista[0] && lista[0].metros > raio ? 3 : max)) break;
  }
  return { lista, longe: !!lista[0] && lista[0].metros > raio };
}
