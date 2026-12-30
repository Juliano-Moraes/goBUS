import type { Parada, Sentido } from '../dados/tipos.ts';

/** Praça Dante Alighieri: referência do Centro. */
export const CENTRO = { lat: -29.168, lng: -51.1794 };

/** Quem passa pelo Centro fica a menos de 750 m da praça; quem não passa, a mais de 1.850 m (28/12/2026). */
const PERTO_DO_CENTRO_M = 1000;

const dist2 = (p: { lat: number; lng: number }) =>
  ((p.lat - CENTRO.lat) * 111_200) ** 2 + ((p.lng - CENTRO.lng) * 97_100) ** 2;

/** "bairro" = Saída bairro (vai para o Centro); "centro" = Saída centro (vai para o bairro). */
export function sentidoNaParada(linha: string, saidaDe: string, paradas: Pick<Parada, 'lat' | 'lng'>[], indice: number): Sentido {
  if (/bairro/i.test(saidaDe)) return 'bairro';
  if (/centro/i.test(saidaDe)) return 'centro';
  if (/^AL/.test(linha) && /EPI/i.test(saidaDe)) return 'centro';
  let perto = 0;
  paradas.forEach((p, i) => { if (dist2(p) < dist2(paradas[perto]!)) perto = i; });
  if (dist2(paradas[perto]!) > PERTO_DO_CENTRO_M ** 2) return 'direto';
  return indice < perto ? 'bairro' : 'centro';
}

/** "Saída da EPI Floresta" → "EPI Floresta" */
export const nomeDaOrigem = (saidaDe: string) => saidaDe.replace(/^(saída|saindo)\s+(d[aoe]s?\s+)?/i, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** Alimentadora sai da EPI, não do Centro: a pessoa precisa saber onde esperar. */
export function avisoEpi(linha: string, saidaDe: string): string | null {
  const epi = /^AL/.test(linha) && /EPI\s+(\S+)/i.exec(saidaDe);
  return epi ? `sai da EPI ${epi[1]}` : null;
}
