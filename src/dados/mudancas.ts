import { NOME_DIA, tabelaDoTipo, type TipoDia } from '../regras/calendario.ts';
import type { Pacote } from './tipos.ts';

export interface Mudanca { linha: string; tipo: 'nova' | 'retirada' | 'trajeto' | 'horario'; texto: string }
const hhmm = (s: number) => `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
const menos = (a: string[], b: string[]) => { const r = [...b]; return a.filter((x) => { const i = r.indexOf(x); if (i < 0) return true; r.splice(i, 1); return false; }); };
const lista = (x: string[]) => (x.length > 6 ? `${x.slice(0, 6).join(', ')} e mais ${x.length - 6}` : x.join(', '));

function resumo(p: Pacote, linhaId: string) {
  const paradas = new Map<string, Set<string>>(), horarios = new Map<string, string[]>();
  const partidas = p.partidas.filter((x) => p.viagens[x.viagemId]!.linhaId === linhaId);
  for (const x of partidas) {
    const v = p.viagens[x.viagemId]!, s = paradas.get(v.saidaDe) ?? paradas.set(v.saidaDe, new Set()).get(v.saidaDe)!;
    for (const q of v.paradas) s.add(p.paradas[q[0]]!.nome);
  }
  for (const tipo of ['util', 'sabado', 'domingo'] as TipoDia[]) {
    const t = tabelaDoTipo(partidas, tipo, p.coletadoEm);
    for (const x of partidas) if (t && x.tabela === t.tabela && String(x.dias) === String(t.dias)) {
      const k = `${p.viagens[x.viagemId]!.saidaDe}, ${NOME_DIA[tipo].toLowerCase()}`;
      (horarios.get(k) ?? horarios.set(k, []).get(k)!).push(hhmm(x.saida));
    }
  }
  return { paradas, horarios };
}

/** O que mudou para o passageiro entre duas coletas. */
export function mudancas(antes: Pacote, agora: Pacote): Mudanca[] {
  const res: Mudanca[] = [], cod = (p: Pacote) => new Map(p.linhas.map((l) => [l.codigo, l]));
  const a = cod(antes), b = cod(agora);
  for (const [c, l] of b) if (!a.has(c)) res.push({ linha: c, tipo: 'nova', texto: `${c} ${l.nome}: linha nova` });
  for (const [c, l] of a) {
    const n = b.get(c);
    if (!n) { res.push({ linha: c, tipo: 'retirada', texto: `${c} ${l.nome}: linha não aparece mais` }); continue; }
    const x = resumo(antes, l.id), y = resumo(agora, n.id);
    for (const [campo, tipo] of [['paradas', 'trajeto'], ['horarios', 'horario']] as const)
      for (const k of new Set([...x[campo].keys(), ...y[campo].keys()])) {
        const v = [...(x[campo].get(k) ?? [])], w = [...(y[campo].get(k) ?? [])], entrou = menos(w, v), saiu = menos(v, w);
        if (entrou.length || saiu.length) res.push({ linha: c, tipo, texto: `${c} ${k}: ${[entrou.length && `entrou ${lista(entrou)}`, saiu.length && `saiu ${lista(saiu)}`].filter(Boolean).join('; ')}` });
      }
  }
  return res;
}
