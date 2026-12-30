/** 'direto': a viagem não passa pelo Centro; mostrar origem → destino. */
export type Sentido = 'bairro' | 'centro' | 'direto';
export interface Parada { id: string; nome: string; lat: number; lng: number }
export interface Linha { id: string; codigo: string; nome: string }
/** `paradas`: [id da parada, segundos desde a saída, sentido naquela parada] */
export interface Viagem {
  id: string; linhaId: string; origem: string; fim: string; destino: string; saidaDe: string; avisoEpi: string | null;
  trajeto: string; paradas: [string, number, Sentido][];
}
/** `dias`: índice 0 = domingo. `saida`: segundos desde a meia-noite. */
export interface Partida { viagemId: string; saida: number; dias: boolean[]; tabela: string }
export interface Pacote {
  versao: 1;
  /** AAAA-MM-DD em Caxias */
  coletadoEm: string;
  /** A fonte só descreve a semana corrente: depois desta data o pacote não vale. */
  validoAte: string;
  linhas: Linha[]; paradas: Record<string, Parada>; viagens: Record<string, Viagem>; partidas: Partida[];
}
export interface Bruto { coletadoEm: string; linhas: any[]; horarios: Record<string, any>; viagens: Record<string, any> }
