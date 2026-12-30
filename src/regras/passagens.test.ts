import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { pacoteVale, passagens } from './passagens.ts';
const util = [false, true, true, true, true, true, false];
const pac = (saida: number, paradas: Pacote['viagens'][string]['paradas']): Pacote => ({
  versao: 1, coletadoEm: '2026-12-28', validoAte: '2026-12-30', linhas: [{ id: 'l', codigo: 'L09', nome: '' }], paradas: {},
  viagens: { v: { id: 'v', linhaId: 'l', origem: '', fim: '', destino: 'X', saidaDe: '', avisoEpi: null, trajeto: '', paradas } },
  partidas: [{ viagemId: 'v', saida, dias: util, tabela: '' }],
});
const em = (s: string) => new Date(s + '-03:00');
const horas = (p: Pacote, q: string, a: string, h = 3) => passagens(p, q, em(a), h).map((x) => x.hora.getTime());
const p = pac(24600, [['p', 0, 'bairro'], ['q', 26, 'bairro']]);
test('horário na parada = saída + segundos', () => expect(horas(p, 'q', '2026-12-28T06:00:00')).toEqual([em('2026-12-28T06:50:26').getTime()]));
test('não mostra em outro dia da semana, nem passagem que já foi, nem além do limite', () => {
  expect(horas(p, 'q', '2027-01-02T06:00:00')).toEqual([]); // sábado
  expect(horas(p, 'q', '2027-01-01T06:00:00')).toEqual([]); // feriado: vale domingo, e ela não roda
  expect(horas(p, 'q', '2026-12-28T06:50:27')).toEqual([]);
  expect(horas(p, 'q', '2026-12-28T03:00:00')).toEqual([]);
});
test('viagem que passa da meia-noite aparece na madrugada seguinte', () => {
  const n = pac(23 * 3600 + 50 * 60, [['p', 0, 'centro'], ['q', 1200, 'centro']]);
  const certo = [em('2026-12-29T00:10:00').getTime()];
  expect(horas(n, 'q', '2026-12-28T23:55:00')).toEqual(certo);
  expect(horas(n, 'q', '2026-12-29T00:05:00')).toEqual(certo);
});
test('circular passa duas vezes na mesma parada', () => {
  expect(horas(pac(24600, [['p', 0, 'bairro'], ['q', 60, 'bairro'], ['p', 600, 'centro']]), 'p', '2026-12-28T06:00:00')).toHaveLength(2);
});
test('pacote vencido é recusado', () => {
  expect(pacoteVale(p, em('2026-12-30T23:00:00'))).toBe(true);
  expect(pacoteVale(p, em('2026-12-31T00:01:00'))).toBe(false);
});
