import type { Linha, Pacote } from '../dados/tipos.ts';
import { procurar, semAcento } from './busca.ts';
import { tabelaDaData, tabelaDoTipo, tipoDoDia } from './calendario.ts';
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

/** Posição do próximo horário de hoje na lista (tamanho da lista = já saíram todos). null: a tabela mostrada não é a de hoje. */
export function proximoDeHoje(p: Pacote, codigo: string, horarios: Coluna['horarios'], dia: string, segundos: number): number | null {
  const l = p.linhas.find((x) => x.codigo === codigo), ps = p.partidas.filter((x) => p.viagens[x.viagemId]!.linhaId === l?.id);
  const hoje = tabelaDaData(ps, dia), vista = tabelaDoTipo(ps, tipoDoDia(dia), p.coletadoEm);
  if (!hoje || !vista || hoje.tabela !== vista.tabela || String(hoje.dias) !== String(vista.dias)) return null;
  const i = horarios.findIndex((h) => { const s = (+h.hora.slice(0, 2) * 60 + +h.hora.slice(3)) * 60; return (s + 59 < h.saida ? s + 86_400 : s) + 59 >= segundos; });
  return i < 0 ? horarios.length : i;
}
