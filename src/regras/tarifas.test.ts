import { expect, test } from 'vitest';
import { CATRACA, custo, integra, mesmaEpi, tarifa } from './tarifas.ts';
const o = (...x: [string, number][]) => x.map(([linha, m]) => ({ linha, embarque: m * 60 }));
test.each<[string, string, number]>([
  ['L02', 'TR01', 60], ['LC20', 'LC71', 60], ['L02', 'L02', 0], ['L25', 'TR01', 60], ['L25', 'LC88', 60],
  [CATRACA, 'L02', 60], [CATRACA, 'LC88', 0], [CATRACA, 'TR01', 0], [CATRACA, 'L25', 60], [CATRACA, 'AL46', 0], [CATRACA, 'T1', 0],
  ['AL46', 'L02', 60], ['AL46', 'TR01', 0], ['AL66', 'L98', 60], ['AL46', 'L98', 0], ['L25', 'AL46', 0],
  ['LI101', 'L25', 120], ['LI101', 'AL46', 120], ['LI101', 'T1', 120], ['LI101', 'LI101', 0], ['L52', 'L29', 120], ['L52', 'L57', 120], ['L02', 'L52', 120],
  ['L25', 'L09', 0], ['AL46', 'AL48', 0], ['T1', 'L02', 0], ['T1', 'T2', 0], ['S1', 'L02', 0], ['S1', 'LI101', 0],
])('matriz: %s com %s = %i min', (a, b, m) => { expect(integra(a, b)).toBe(m); expect(integra(b, a)).toBe(m); });
test('urbana: 9,00 em dinheiro, cartão do banco, Pix e vale-transporte; o vale integra, os outros não', () => {
  expect([tarifa('L25', 'dinheiro'), tarifa('L25', 'vt'), tarifa('L25', 'cartao'), tarifa('L25', 'estudante')]).toEqual([9, 9, 6.5, 4.5]);
  expect([custo(o(['L25', 0], ['TR01', 40]), 'vt').total, custo(o(['L25', 0], ['TR01', 40]), 'dinheiro').total]).toEqual([9, 18]);
});
test('com cartão e integração, paga uma vez; em dinheiro, paga todas', () => {
  expect(custo(o(['L25', 0], ['TR01', 40]), 'cartao')).toEqual({ total: 6.5, distrital: 0, integrou: true, confirmar: false });
  expect(custo(o(['L25', 0], ['TR01', 40]), 'dinheiro')).toMatchObject({ total: 18, integrou: false });
});
test('passou do prazo ou do terceiro ônibus: paga de novo', () => {
  expect(custo(o(['L25', 0], ['TR01', 61]), 'cartao').total).toBe(13);
  expect(custo(o(['L25', 0], ['TR01', 20], ['L02', 65]), 'cartao').total).toBe(13);
  expect(custo(o(['L25', 0], ['TR01', 10], ['L02', 20], ['LC20', 30]), 'cartao').total).toBe(13);
  expect(custo(o(['L52', 0], ['L29', 119]), 'cartao').total).toBe(6.5);
});
test('comum com comum paga duas; seletivo custa 9 em qualquer forma; a pé não custa', () => {
  expect(custo(o(['L25', 0], ['L09', 20]), 'cartao').total).toBe(13); expect(custo(o(['S1', 0], ['L02', 10]), 'estudante').total).toBe(13.5); expect(custo([], 'cartao').total).toBe(0);
});
test('troca dentro da EPI não cobra, em qualquer forma; seletivo cobra', () => {
  const t = (a: string, b: string) => [{ linha: a, embarque: 0 }, { linha: b, embarque: 5400, naEpi: true, epi: true }];
  expect(custo(t('AL69', 'TR01'), 'cartao').total).toBe(6.5); expect(custo(t('AL69', 'TR01'), 'dinheiro').total).toBe(9); expect(custo(t('S1', 'AL69'), 'cartao').total).toBe(15.5);
  expect([mesmaEpi('EPI Floresta', 'EPI Floresta'), mesmaEpi('EPI Floresta', 'EPI Imigrante'), mesmaEpi('Rua A', 'Rua A')]).toEqual([true, false, false]);
});
test('entrando a pé na EPI vale a catraca, não o ônibus', () => {
  expect(custo([{ linha: 'L25', embarque: 0 }, { linha: 'AL46', embarque: 1200, epi: true }], 'cartao').total).toBe(6.5);
  expect(custo([{ linha: 'AL46', embarque: 0, epi: true }, { linha: 'L25', embarque: 1200 }], 'cartao').total).toBe(6.5);
  expect(custo([{ linha: 'AL46', embarque: 0 }, { linha: 'AL48', embarque: 1200, epi: true }], 'cartao').total).toBe(13);
});
test('depois da troca na EPI, conta onde o cartão foi passado por último', () => {
  const v = (b: string) => [{ linha: 'AL46', embarque: 0 }, { linha: 'TR01', embarque: 900, naEpi: true, epi: true }, { linha: b, embarque: 1800 }];
  expect(custo(v('L02'), 'cartao').total).toBe(6.5); expect(custo(v('L25'), 'cartao').total).toBe(13);
});
test('tarifas das distritais, conforme o site oficial', () => {
  expect(['LI101', 'LI102', 'LI103', 'LI104', 'LI107'].map((l) => tarifa(l, 'dinheiro'))).toEqual([18, 21.8, 31.5, 27, 18]);
  expect([tarifa('LI104', 'cartao'), tarifa('LI104', 'vt'), tarifa('LI104', 'estudante'), tarifa('LI999', 'dinheiro')]).toEqual([12, 12, 9, null]);
});
test.each([['cartao', 6.5, 12], ['vt', 9, 12], ['estudante', 4.5, 9]] as const)('com distrital, %s: só soma os valores, sem integração, nos dois sentidos', (forma, urbana, distrital) => {
  for (const x of [o(['L25', 0], ['LI101', 30]), o(['LI101', 0], ['L25', 30])]) { const c = custo(x, forma); expect(c.total).toBeCloseTo(urbana + distrital); expect(c).toMatchObject({ distrital, integrou: false }); }
  expect(custo(o(['LI101', 0]), forma)).toMatchObject({ total: distrital, distrital });
});
test('a integração entre as urbanas da mesma viagem continua valendo', () => expect(custo(o(['LI101', 0], ['TR01', 60], ['LC20', 80]), 'cartao')).toMatchObject({ total: 18.5, distrital: 12, integrou: true }));
test('urbana e distrital em dinheiro: paga as duas', () => expect(custo(o(['L25', 0], ['LI101', 30]), 'dinheiro').total).toBe(27));
test('exemplo do Juliano: AL46 às 13:08 vale até 14:08', () => {
  expect(custo(o(['AL46', 788], ['L02', 848]), 'cartao').total).toBe(6.5); expect(custo(o(['AL46', 788], ['L02', 849]), 'cartao').total).toBe(13);
});

test('Desvio Rizzo → Jaconi (Juliano, 28/12): troncal pela EPI é uma tarifa; depois dela, comum paga de novo e integração não', () => {
  const via = (...fim: string[]) => custo([{ linha: 'AL14', embarque: 0 }, { linha: 'TR01', embarque: 1300, naEpi: true, epi: true }, ...fim.map((linha) => ({ linha, embarque: 2700 }))], 'cartao').total;
  expect([via(), via('L06'), via('L11'), via('L121'), via('LC20'), via('LC86')]).toEqual([6.5, 13, 13, 13, 6.5, 6.5]);
});
