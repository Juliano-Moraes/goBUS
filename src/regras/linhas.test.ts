import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { buscarLinhas, linhasEmOrdem, proximoDeHoje } from './linhas.ts';
const util = [false, true, true, true, true, true, false], l = (codigo: string, nome: string) => ({ id: codigo, codigo, nome });
const v = (id: string, ...ps: string[]): any => ({ id, linhaId: id, paradas: ps.map((q) => [q, 0, 'centro']) });
const p = {
  coletadoEm: '2026-12-28', linhas: [l('AL14', 'Desvio Rizzo'), l('L100', 'Pioneiro'), l('L29', 'Iracema'), l('LI103', 'Sem horário')],
  paradas: { a: { id: 'a', nome: 'Rua Sinimbu, 10' }, b: { id: 'b', nome: 'Rua X' } },
  viagens: { AL14: v('AL14', 'b'), L100: v('L100', 'a'), L29: v('L29', 'a', 'b') },
  partidas: ['AL14', 'L100', 'L29'].map((viagemId) => ({ viagemId, saida: 0, dias: util, tabela: 'Dias úteis' })),
} as unknown as Pacote;
const todas = linhasEmOrdem(p), cod = (x: { codigo: string }[]) => x.map((y) => y.codigo);
test('ordem por número, sem as que não têm horário', () => expect(cod(todas)).toEqual(['L29', 'L100', 'AL14']));
test('acha digitando ou falando', () => {
  for (const t of ['29', 'l29', 'L 29', 'linha 29', 'iracema', 'ônibus da Iracema']) expect(cod(buscarLinhas(t, todas, p).linhas)).toEqual(['L29']);
  expect(cod(buscarLinhas('al 14', todas, p).linhas)).toEqual(['AL14']);
});
test('rua mostra as linhas que passam nela', () => expect(cod(buscarLinhas('sinimbu', todas, p).passam)).toEqual(['L29', 'L100']));
test('próximo horário de hoje', () => {
  const h = (hora: string, saida: number) => ({ hora, saida, destino: '', viagemId: '' }), hs = [h('06:00', 21600), h('15:50', 57000), h('00:10', 86100)];
  const em = (s: number, dia = '2026-12-28') => proximoDeHoje(p, 'L29', hs, dia, s);
  expect([em(0), em(21659), em(21660), em(80000), em(87060), em(0, '2026-12-27')]).toEqual([0, 0, 1, 2, 3, null]);
});
