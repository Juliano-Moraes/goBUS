import { expect, test } from 'vitest';
import { mudancas } from './mudancas.ts';
import type { Pacote } from './tipos.ts';
const util = [false, true, true, true, false, false, false];
const pac = (codigo: string, horas: number[], paradas: string[], tabela = '28/12 - Dias úteis', coletadoEm = '2026-12-28'): Pacote => ({
  versao: 1, coletadoEm, validoAte: '', linhas: [{ id: 'l', codigo, nome: 'N' }], paradas: Object.fromEntries(paradas.map((n) => [n, { id: n, nome: n, lat: 0, lng: 0 }])),
  viagens: { v: { id: 'v', linhaId: 'l', origem: '', fim: '', destino: 'X', saidaDe: 'Saída do centro', avisoEpi: null, trajeto: '', paradas: paradas.map((n) => [n, 0, 'centro']) } },
  partidas: horas.map((h) => ({ viagemId: 'v', saida: h * 3600, dias: util, tabela })),
});
test('nada mudou, mesmo com outro nome de semana', () => expect(mudancas(pac('L09', [6, 7], ['A']), pac('L09', [6, 7], ['A'], '04/01 - Dias úteis', '2027-01-04'))).toEqual([]));
test('horário e trajeto', () => expect(mudancas(pac('L09', [6, 23], ['A', 'B']), pac('L09', [6, 21], ['A', 'C'])).map((m) => m.texto)).toEqual([
  'L09 Saída do centro: entrou C; saiu B', 'L09 Saída do centro, dias úteis: entrou 21:00; saiu 23:00']));
test('linha nova e retirada', () => expect(mudancas(pac('L109', [6], ['A']), pac('T1', [6], ['A'])).map((m) => m.tipo)).toEqual(['nova', 'retirada']));
