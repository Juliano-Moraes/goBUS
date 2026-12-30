import type { Pacote, Partida, Sentido } from '../dados/tipos.ts';
import { NOME_DIA, tabelaDoTipo, type TipoDia } from './calendario.ts';

export interface Coluna { tipo: TipoDia; dias: string; horarios: { hora: string; destino: string; viagemId: string; saida: number }[] }
export interface Bloco { sentido: Sentido; titulo: string; saidaDe: string; colunas: Coluna[]; trajetos: { nome: string; paradas: string[]; ids: string[] }[] }
export interface Tabela { codigo: string; nome: string; parada: string | null; coletadoEm: string; blocos: Bloco[] }

const TIPOS: TipoDia[] = ['util', 'sabado', 'domingo', 'feriado'];
const hhmm = (s: number) => { const m = Math.floor(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** Tabela da linha por tipo de dia. Com `paradaId`, os horários são os daquela parada; sem ele, os de saída. */
export function tabelaDaLinha(p: Pacote, codigo: string, paradaId?: string): Tabela | null {
  const linha = p.linhas.find((l) => l.codigo === codigo);
  if (!linha) return null;
  const partidas = p.partidas.filter((x) => p.viagens[x.viagemId]!.linhaId === linha.id);
  const blocos = new Map<string, Bloco & { h: Map<TipoDia, { s: number; destino: string; viagemId: string; saida: number }[]> }>();
  const incluir = (x: Partida, tipo: TipoDia) => {
    const v = p.viagens[x.viagemId]!;
    for (const [, seg, sentido] of paradaId ? v.paradas.filter((q) => q[0] === paradaId) : v.paradas.slice(0, 1)) {
      // sem parada escolhida, linha que atravessa a cidade também mostra as pontas (os dois lados sairiam "do bairro")
      const atravessa = !paradaId && !/bairro|centro/i.test(v.saidaDe) && !/^AL/.test(codigo);
      const direto = sentido === 'direto' || atravessa, chave = direto ? `${v.origem}>${v.fim}` : `${v.saidaDe}|${sentido}`;
      const b = blocos.get(chave) ?? blocos.set(chave, {
        sentido, saidaDe: v.saidaDe, titulo: direto ? `${v.origem} → ${v.fim}` : sentido === 'bairro' ? 'Saída bairro' : 'Saída centro',
        colunas: [], trajetos: [], h: new Map(TIPOS.map((t) => [t, []])),
      }).get(chave)!;
      b.h.get(tipo)!.push({ s: x.saida + (paradaId ? seg : 0), destino: v.destino, viagemId: v.id, saida: x.saida });
      if (!b.trajetos.some((t) => t.nome === v.destino)) b.trajetos.push({ nome: v.destino, paradas: v.paradas.map((q) => p.paradas[q[0]]!.nome), ids: v.paradas.map((q) => q[0]) });
    }
  };
  for (const tipo of TIPOS) {
    const t = tabelaDoTipo(partidas, tipo, p.coletadoEm);
    for (const x of partidas) if (t && x.tabela === t.tabela && String(x.dias) === String(t.dias)) incluir(x, tipo);
  }
  return {
    codigo, nome: linha.nome, parada: paradaId ? p.paradas[paradaId]?.nome ?? null : null, coletadoEm: p.coletadoEm,
    blocos: [...blocos.values()].map(({ h, ...b }) => ({
      ...b, colunas: TIPOS.map((tipo) => ({ tipo, dias: NOME_DIA[tipo], horarios: h.get(tipo)!.sort((a, c) => a.s - c.s).map((x) => ({ hora: hhmm(x.s), destino: x.destino, viagemId: x.viagemId, saida: x.saida })) })),
    })),
  };
}

/** Planilha que o Excel em português abre direto (ponto e vírgula e acentos corretos). */
export function tabelaEmCsv(t: Tabela): string {
  const c = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const linhas = [['Linha', 'Nome', 'Sentido', 'Dias', 'Horário', 'Parada', 'Trajeto']];
  for (const b of t.blocos) for (const k of b.colunas) for (const h of k.horarios)
    linhas.push([t.codigo, t.nome, b.titulo, k.dias, h.hora, t.parada ?? 'Ponto inicial', h.destino]);
  return '\ufeff' + linhas.map((l) => l.map(c).join(';')).join('\r\n');
}
