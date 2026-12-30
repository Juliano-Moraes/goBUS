import { tabelaDaData } from './calendario.ts';
import type { Pacote, Partida, Sentido } from '../dados/tipos.ts';

export interface Passagem { linha: string; viagemId: string; destino: string; sentido: Sentido; saida: number; hora: Date; ultima: boolean }

const FUSO = 3 * 3600; // Caxias: UTC-3, sem horário de verão
const meiaNoite = (t: number) => Math.floor((t - FUSO) / 86_400) * 86_400 + FUSO;
export const diaEmCaxias = (d: Date) => new Date(d.getTime() - FUSO * 1000).toISOString().slice(0, 10);

/** Pacote velho não serve: a tabela da fonte muda toda semana (feriado, verão). */
export const pacoteVale = (p: Pacote, agora: Date) => { const d = diaEmCaxias(agora); return d >= p.coletadoEm && d <= p.validoAte; };

/** Passagens de tabela numa parada, da hora atual até `horas` à frente, em ordem. */
export function passagens(p: Pacote, paradaId: string, agora: Date, horas: number): Passagem[] {
  const t = agora.getTime() / 1000, fim = t + horas * 3600, hoje = meiaNoite(t);
  const codigo = new Map(p.linhas.map((l) => [l.id, l.codigo]));
  const res: Passagem[] = [];
  const aqui = new Map<string, number[]>();
  for (const v of Object.values(p.viagens)) {
    const idx = v.paradas.flatMap((q, i) => (q[0] === paradaId ? [i] : []));
    if (idx.length) aqui.set(v.id, idx);
  }
  const porLinha = new Map<string, Partida[]>();
  for (const pt of p.partidas) {
    const l = p.viagens[pt.viagemId]!.linhaId;
    (porLinha.get(l) ?? porLinha.set(l, []).get(l)!).push(pt);
  }
  const valeEm = new Map<string, string | undefined>();
  const vale = (l: string, base: number) => {
    const dia = diaEmCaxias(new Date(base * 1000)), k = l + dia;
    if (!valeEm.has(k)) { const t = tabelaDaData(porLinha.get(l)!, dia); valeEm.set(k, t && t.tabela + t.dias); }
    return valeEm.get(k);
  };
  for (const pt of p.partidas) for (const i of aqui.get(pt.viagemId) ?? []) {
    const v = p.viagens[pt.viagemId]!, [, seg, sentido] = v.paradas[i]!;
    // ontem entra por causa das viagens que passam da meia-noite
    for (const base of [hoje - 86_400, hoje, hoje + 86_400]) {
      const hora = base + pt.saida + seg;
      if (hora >= t && hora <= fim && vale(v.linhaId, base) === pt.tabela + pt.dias)
        res.push({ linha: codigo.get(v.linhaId)!, viagemId: v.id, destino: v.destino, sentido, saida: pt.saida, hora: new Date(hora * 1000), ultima: i === v.paradas.length - 1 });
    }
  }
  return res.sort((a, b) => a.hora.getTime() - b.hora.getTime());
}
