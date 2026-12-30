import type { Viagem } from '../dados/tipos.ts';
import { diaEmCaxias } from './passagens.ts';

/** `proxima`: índice da próxima parada na viagem. `em`: hora da posição, em segundos desde a meia-noite. */
export interface Veiculo { onibus: string; lat: number; lng: number; saida: number; proxima: number; atraso: number; em: number }
export function lerVeiculos(r: any): Veiculo[] {
  const seg = (t: unknown) => { const m = /^(\d\d):(\d\d)(?::(\d\d))?$/.exec(String(t)); return m ? +m[1]! * 3600 + +m[2]! * 60 + +(m[3] ?? 0) : null; }, res: Veiculo[] = [];
  for (const v of Array.isArray(r) ? r : []) {
    const saida = seg(v?.startTime), em = seg(v?.positionTime);
    if (saida === null || em === null || !Number.isFinite(v.lat) || !Number.isFinite(v.lng) || !v.vehicleId) continue;
    res.push({ onibus: String(v.vehicleId), lat: v.lat, lng: v.lng, saida, proxima: Math.max(0, (Number(v.seq) || 1) - 1), atraso: Number(v.delay) || 0, em });
  }
  return res;
}
const DIA = 86_400, FOLGA_FIM = 12 * 60;
/** Segundos desde que esta saída começou; negativo = ainda não saiu. Serve também para a viagem que passa da meia-noite. */
export function desdeASaida(saida: number, agora: Date): number {
  const t = agora.getTime() / 1000 - Date.parse(diaEmCaxias(agora) + 'T00:00:00-03:00') / 1000, d = ((t - saida) % DIA + DIA) % DIA;
  return d > DIA / 2 ? d - DIA : d;
}
/** A volta desta saída está acontecendo agora? Conta 12 min de atraso no fim. */
export function rodando(v: Viagem, saida: number, agora: Date): boolean {
  const d = desdeASaida(saida, agora);
  return d >= 0 && d <= v.paradas.at(-1)![1] + FOLGA_FIM;
}
/** Paradas da próxima do ônibus até a da pessoa, incluindo as duas. null = já passou por ela. */
export function ateMim(v: Viagem, proxima: number, paradaId: string): number[] | null {
  const alvo = v.paradas.findIndex((q, i) => i >= proxima && q[0] === paradaId);
  return alvo < 0 ? null : Array.from({ length: alvo - proxima + 1 }, (_, i) => proxima + i);
}
