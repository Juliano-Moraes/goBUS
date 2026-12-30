import type { Pacote, Partida } from '../dados/tipos.ts';
import { tabelaDoTipo, type TipoDia } from './calendario.ts';

export const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Acha pelo começo de cada palavra, sem ligar para acento, ordem ou pontuação: "bom pastor 347", "l25", "25". */
export function procurar<T>(texto: string, itens: T[], nome: (x: T) => string, limite = 30): T[] {
  const partes = semAcento(texto).split(/[^a-z0-9]+/).filter(Boolean);
  const achados: { x: T; nota: number }[] = [];
  for (const x of itens) {
    const palavras = semAcento(nome(x)).split(/[^a-z0-9]+/).filter(Boolean);
    let nota = 0;
    const serve = partes.every((t) => palavras.some((w, i) => {
      const codigo = i === 0 && /^\d+$/.test(t) && w.replace(/^[a-z]+0*/, '') === t.replace(/^0+/, ''); // "25" acha L25
      if (!w.startsWith(t) && !codigo) return false;
      nota += (w === t || codigo ? 2 : 1) + (i === 0 ? 1 : 0);
      return true;
    }));
    if (serve) achados.push({ x, nota });
  }
  return achados.sort((a, b) => b.nota - a.nota).slice(0, limite).map((a) => a.x);
}

/** Para um tipo de dia: em cada parada, os códigos das linhas que passam. Parada fora do mapa = não circula. */
export function linhasPorParada(p: Pacote, tipo: TipoDia): Map<string, Set<string>> {
  const porLinha = new Map<string, Partida[]>(), res = new Map<string, Set<string>>();
  for (const x of p.partidas) {
    const l = p.viagens[x.viagemId]!.linhaId;
    (porLinha.get(l) ?? porLinha.set(l, []).get(l)!).push(x);
  }
  for (const l of p.linhas) {
    const partidas = porLinha.get(l.id) ?? [], t = tabelaDoTipo(partidas, tipo, p.coletadoEm);
    const viagens = new Set(partidas.filter((x) => t && x.tabela === t.tabela && String(x.dias) === String(t.dias)).map((x) => x.viagemId));
    for (const v of viagens) for (const [id] of p.viagens[v]!.paradas) (res.get(id) ?? res.set(id, new Set()).get(id)!).add(l.codigo);
  }
  return res;
}
