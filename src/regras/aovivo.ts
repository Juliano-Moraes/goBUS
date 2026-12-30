import type { Passagem } from './passagens.ts';

/** Resposta da fonte já enxuta: `seg` = segundos desde a meia-noite na parada; `onibus` = prefixo, se já está na rua. */
export interface Vivo { viagemId: string; saida: number; seg: number; onibus?: string }
export interface PassagemViva extends Passagem { onibus?: string; confirmada: boolean }

/** Lê a consulta por parada. Item em formato inesperado é ignorado, não derruba a lista. */
export function lerVivo(r: any): Vivo[] {
  const res: Vivo[] = [];
  for (const t of Array.isArray(r?.trips) ? r.trips : []) for (const d of Array.isArray(t?.departures) ? t.departures : []) {
    const s = /P(\d\d)(\d\d)(\d\d)$/.exec(String(d?.tripFeedId)), h = /^(\d\d):(\d\d):(\d\d)$/.exec(String(d?.time));
    if (!s || !h) continue;
    const seg = (m: RegExpExecArray) => +m[1]! * 3600 + +m[2]! * 60 + +m[3]!;
    res.push({ viagemId: String(t.tripId), saida: seg(s), seg: seg(h), ...(d.vehicleId ? { onibus: String(d.vehicleId) } : {}) });
  }
  return res;
}

/**
 * Troca o horário de tabela pelo da consulta, quando há. `tabela` deve começar um pouco antes de agora,
 * para achar ônibus atrasado. Sem consulta (null), fica só a tabela.
 */
export function juntar(tabela: Passagem[], vivo: Vivo[] | null, agora: Date): PassagemViva[] {
  const res: PassagemViva[] = tabela.map((x) => ({ ...x, confirmada: false }));
  for (const v of vivo ?? []) {
    let melhor: PassagemViva | undefined, hora = 0, dif = 2 * 3_600_000;
    for (const x of res) {
      if (x.confirmada || x.viagemId !== v.viagemId || x.saida !== v.saida) continue;
      const t = x.hora.getTime(), meiaNoite = Math.floor((t - 108e5) / 864e5) * 864e5 + 108e5;
      for (const dia of [-1, 0, 1]) { const h = meiaNoite + dia * 864e5 + v.seg * 1000; if (Math.abs(h - t) < dif) { melhor = x; hora = h; dif = Math.abs(h - t); } }
    }
    if (melhor) { melhor.hora = new Date(hora); melhor.confirmada = true; if (v.onibus) melhor.onibus = v.onibus; }
  }
  // a consulta lista em ordem: se ela já está numa saída posterior da mesma viagem, a anterior já passou
  const primeira = new Map<string, number>();
  res.forEach((x, i) => { if (x.confirmada && !primeira.has(x.viagemId)) primeira.set(x.viagemId, i); });
  return res.filter((x, i) => x.hora.getTime() >= agora.getTime() - 30_000 && (x.confirmada || i > (primeira.get(x.viagemId) ?? -1)))
    .sort((a, b) => a.hora.getTime() - b.hora.getTime());
}
