/** Avisos de uma viagem programada: quantos minutos antes da hora de sair. */
export const AVISOS = [15, 5, 0] as const;
export type Aviso = (typeof AVISOS)[number];
/** Qual aviso já venceu, sem olhar se foi dado. Se dois venceram juntos (app fechado), vale o mais recente. null = ainda é cedo. */
export const vencido = (inicio: number, seg: number): Aviso | null => [...AVISOS].reverse().find((m) => inicio - seg <= m * 60) ?? null;
/** O aviso a dar agora. `ultimo`: o último que já foi dado. */
export function avisoDevido(inicio: number, seg: number, ultimo: Aviso | null): Aviso | null {
  const v = vencido(inicio, seg);
  return v === null || (ultimo !== null && v >= ultimo) ? null : v;
}
/** Meia hora depois da saída, a viagem programada não serve mais. */
export const caducou = (inicio: number, seg: number) => seg - inicio > 1800;
/** Os avisos que ainda vão acontecer, prontos para o relógio do celular. `em`: hora do aviso, em segundos. */
export const avisosDaViagem = (inicio: number, para: string, seg: number) => AVISOS.filter((m) => inicio - m * 60 > seg)
  .map((min) => ({ min, em: inicio - min * 60, titulo: min ? `Sua viagem começa em ${min} minutos` : 'Hora de sair', texto: `Para ${para}. Toque para iniciar o passo a passo.` }));
