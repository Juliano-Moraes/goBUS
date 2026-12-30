import type { Linha, Pacote, Parada } from '../dados/tipos.ts';
import { procurar, semAcento } from './busca.ts';
import { distancia, type Lugar } from './perto.ts';
import type { Coluna } from './tabela.ts';

const ORDEM = ['L', 'TR', 'T', 'AL', 'LC', 'S', 'LI'];
const partes = (c: string) => { const m = /^([A-Z]+)0*(\d*)/.exec(c); return [ORDEM.indexOf(m?.[1] ?? '') >>> 0, Number(m?.[2] ?? 0)] as const; };
/** Linhas que têm horário, das mais comuns para as do interior, em ordem de número. */
export function linhasEmOrdem(p: Pacote): Linha[] {
  const tem = new Set(p.partidas.map((x) => p.viagens[x.viagemId]!.linhaId));
  return p.linhas.filter((l) => tem.has(l.id)).sort((a, b) => { const x = partes(a.codigo), y = partes(b.codigo); return x[0] - y[0] || x[1] - y[1]; });
}

/** "l29", "29", "linha 29", "iracema" → pelo código ou nome. Nome de rua → `passam`: linhas com parada nela. */
export function buscarLinhas(texto: string, linhas: Linha[], p: Pacote): { linhas: Linha[]; passam: Linha[] } {
  const t = semAcento(texto).replace(/\b(linhas?|onibus|horarios?|da|do|de)\b/g, ' ').replace(/\b(l|al|lc|li|tr|t|s) (?=\d)/g, '$1').trim();
  const achadas = procurar(t, linhas, (l) => `${l.codigo} ${l.nome}`);
  if (!/[a-z]{3}/.test(t)) return { linhas: achadas, passam: [] };
  const ids = new Set(procurar(t, Object.values(p.paradas), (q) => q.nome, 400).map((q) => q.id));
  return { linhas: achadas, passam: linhasNasParadas(ids, linhas, p).filter((l) => !achadas.includes(l)) };
}
export function linhasNasParadas(ids: Set<string>, linhas: Linha[], p: Pacote): Linha[] {
  const passa = new Set(Object.values(p.viagens).filter((v) => v.paradas.some((q) => ids.has(q[0]))).map((v) => v.linhaId));
  return linhas.filter((l) => passa.has(l.id));
}

/** Posição do próximo horário de hoje na lista (tamanho da lista = já saíram todos). */
export function proximoDeHoje(horarios: Coluna['horarios'], segundos: number): number {
  const i = horarios.findIndex((h) => { const s = (+h.hora.slice(0, 2) * 60 + +h.hora.slice(3)) * 60; return (s + 59 < h.saida ? s + 86_400 : s) + 59 >= segundos; });
  return i < 0 ? horarios.length : i;
}

/** "29 sinimbu", "linha L29 rua sinimbu" → linha e lugar no mesmo texto. "20 de setembro" é rua, não linha. */
export function linhaELugar(texto: string, linhas: Linha[]): { linhas: Linha[]; lugar: string } | null {
  const m = /^\s*(?:linha\s+|[oô]nibus\s+)?(?:(l|al|lc|li|tr|t|s)\s*)?0*(\d{1,3})\s*[,-]?\s+(?!de\s)(.{3,})$/i.exec(texto);
  if (!m) return null;
  const achadas = linhas.filter((l) => { const c = /^([A-Z]+)0*(\d+)$/.exec(l.codigo); return c && c[2] === m[2] && (!m[1] || c[1] === m[1].toUpperCase()); });
  return achadas.length ? { linhas: achadas, lugar: m[3]!.trim() } : null;
}

export interface ParadaDoLocal { parada: Parada; metros: number; /** a parada fica na própria rua informada */ naRua: boolean; /** há outra bem mais perto, mas poucas saídas passam nela */ rara?: { parada: Parada; saidas: number } }
/** Parada da linha mais perto de um lugar, entre as que a maioria destas saídas atende. No ponto final não se embarca. */
export function paradaPertoDe(p: Pacote, saidas: { viagemId: string }[], local: Lugar & { nome: string }): ParadaDoLocal | null {
  const vezes = new Map<string, number>(), rua = /^(rua|avenida|travessa|estrada|rodovia|br)\b/i.test(local.nome) ? semAcento(local.nome.split(',')[0]!) : null;
  for (const x of saidas) for (const id of new Set(p.viagens[x.viagemId]!.paradas.slice(0, -1).map((q) => q[0]))) vezes.set(id, (vezes.get(id) ?? 0) + 1);
  // a rua vem como um ponto só; as paradas que ficam nela mostram por onde ela passa. Com número, vale o ponto
  const naMesma = (q: Parada) => { const n = semAcento(q.nome); return !!rua && (n === rua || n.startsWith(rua + ',')); };
  const pontos: Lugar[] = rua && !local.nome.includes(',') ? [local, ...Object.values(p.paradas).filter(naMesma)] : [local];
  const minimo = Math.max(0, ...vezes.values()) / 2;
  const medidas = [...vezes].map(([id, saidas]) => { const parada = p.paradas[id]!; return { parada, saidas, metros: Math.min(...pontos.map((x) => distancia(parada, x))), naRua: naMesma(parada) }; }).sort((a, b) => a.metros - b.metros || distancia(a.parada, local) - distancia(b.parada, local));
  const todas = medidas.filter((x) => x.saidas >= minimo), r = (local.nome.includes(',') ? undefined : todas.find((x) => x.naRua)) ?? todas[0], perto = medidas[0];
  if (!r) return null;
  return { parada: r.parada, metros: r.metros, naRua: r.naRua, ...(perto!.saidas < minimo && perto!.metros + 80 < r.metros ? { rara: { parada: perto!.parada, saidas: perto!.saidas } } : {}) };
}
