import type { Pacote } from '../dados/tipos.ts';
import { distancia, type Lugar } from './perto.ts';
import type { Rota } from './rota.ts';

/** `dentro`: já entrou no ônibus. `indice`: última parada por onde passou, na lista da viagem. */
export interface Andamento { passo: number; dentro: boolean; indice: number }
export const COMECO: Andamento = { passo: 0, dentro: false, indice: -1 };
export type Fase = 'andando' | 'esperando' | 'noOnibus' | 'desca' | 'chegou';
export interface Situacao { fase: Fase; metros: number; faltam: number }

export const proximoPasso = (a: Andamento): Andamento => ({ passo: a.passo + 1, dentro: false, indice: -1 });

/** Anda para a frente conforme a posição; nunca volta sozinho. */
export function avancar(p: Pacote, r: Rota, a: Andamento, eu: Lugar): Andamento {
  const x = r.passos[a.passo];
  if (!x) return a;
  if (x.tipo === 'pe') return distancia(eu, x.ate) <= 40 ? proximoPasso(a) : a;
  const ps = p.viagens[x.viagemId]?.paradas;
  if (!ps) return a;
  let indice = Math.max(a.indice, x.emb), perto = Infinity;
  for (let i = indice; i <= Math.min(x.des, indice + 6); i++) { const m = distancia(eu, p.paradas[ps[i]![0]]!); if (m < 150 && m < perto) { perto = m; indice = i; } }
  const dentro = a.dentro || (indice > x.emb && distancia(eu, x.de) > 150);
  if (!dentro) return a;
  if (distancia(eu, x.ate) <= 45) return proximoPasso(a);
  return a.dentro && a.indice === indice ? a : { ...a, dentro, indice };
}

export function situacaoDaViagem(r: Rota, a: Andamento, eu: Lugar | null): Situacao {
  const x = r.passos[a.passo];
  if (!x) return { fase: 'chegou', metros: 0, faltam: 0 };
  if (x.tipo === 'pe') return { fase: 'andando', metros: eu ? Math.max(10, Math.round((distancia(eu, x.ate) * 1.3) / 10) * 10) : x.metros, faltam: 0 };
  if (!a.dentro) return { fase: 'esperando', metros: 0, faltam: x.des - x.emb };
  const faltam = x.des - Math.max(a.indice, x.emb), metros = eu ? Math.round(distancia(eu, x.ate)) : Infinity;
  return { fase: faltam <= 1 || metros < 300 ? 'desca' : 'noOnibus', metros, faltam };
}
