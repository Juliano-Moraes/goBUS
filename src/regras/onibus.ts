import type { Viagem } from '../dados/tipos.ts';
import { diaEmCaxias } from './passagens.ts';
import type { Lugar } from './perto.ts';
import { recorte, type Coord } from './trajeto.ts';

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
/** Onde o ônibus deveria estar pela tabela, `t` segundos depois da saída. Serve só enquanto o GPS dele não chega. */
export function posicaoPrevista(v: Viagem, paradas: Record<string, Lugar>, coords: Coord[], t: number): Lugar | null {
  const i = v.paradas.findIndex((q, k) => k > 0 && t < q[1]);
  if (t < 0 || i < 1) return null;
  const a = v.paradas[i - 1]!, b = v.paradas[i]!, de = paradas[a[0]]!, ate = paradas[b[0]]!, c = recorte(coords, de, ate, [de, ate]);
  const som = [0];
  for (let k = 1; k < c.length; k++) som.push(som[k - 1]! + Math.hypot(c[k]![0] - c[k - 1]![0], c[k]![1] - c[k - 1]![1]));
  const x = som.at(-1)! * ((t - a[1]) / (b[1] - a[1] || 1)), k = Math.max(1, som.findIndex((s) => s >= x)), f = (x - som[k - 1]!) / (som[k]! - som[k - 1]! || 1);
  return { lng: c[k - 1]![0] + (c[k]![0] - c[k - 1]![0]) * f, lat: c[k - 1]![1] + (c[k]![1] - c[k - 1]![1]) * f };
}
export type Partida = 'cedo' | 'atrasado' | 'saiu' | 'passou';
/**
 * O ônibus que a pessoa vai pegar já começou a viagem? Só diz que saiu quando o GPS dele passou do ponto inicial.
 * `embarque`: posição da parada da pessoa na viagem. `desde`: segundos desde a hora de saída da tabela (negativo = ainda não deu a hora).
 */
export function partidaDoOnibus(proxima: number | null, embarque: number, desde: number): Partida {
  if (proxima !== null && proxima >= 1) return proxima > embarque ? 'passou' : 'saiu';
  return desde > 180 ? 'atrasado' : 'cedo';
}
