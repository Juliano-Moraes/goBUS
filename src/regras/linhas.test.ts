import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { buscarLinhas, linhaELugar, linhasEmOrdem, paradaPertoDe, proximoDeHoje } from './linhas.ts';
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
  const em = (s: number) => proximoDeHoje(hs, s);
  expect([em(0), em(21659), em(21660), em(80000), em(87060)]).toEqual([0, 0, 1, 2, 3]);
});
test('linha e rua no mesmo texto', () => {
  const r = (t: string) => { const x = linhaELugar(t, todas); return x && [cod(x.linhas), x.lugar]; };
  expect([r('29 sinimbu'), r('linha L29 rua sinimbu'), r('al 14 rizzo'), r('20 de setembro'), r('29'), r('sinimbu 29')]).toEqual([[['L29'], 'sinimbu'], [['L29'], 'rua sinimbu'], [['AL14'], 'rizzo'], null, null, null]);
});
test('parada mais perto do lugar: na própria rua primeiro, e só se a maioria das saídas passa', () => {
  const q = (id: string, nome: string, lat: number) => ({ id, nome, lat, lng: -51 });
  const x = { paradas: { a: q('a', 'Rua Sinimbu, 10', -29.01), b: q('b', 'Rua X', -29.001), c: q('c', 'Rua Y', -29), f: q('f', 'Fim', -29) }, viagens: { v: v('v', 'a', 'b', 'f'), w: v('w', 'c', 'a', 'b', 'f') } } as unknown as Pacote;
  const s = ['v', 'v', 'w'].map((viagemId) => ({ viagemId })), em = (nome: string) => { const r = paradaPertoDe(x, s, { lat: -29, lng: -51, nome })!; return [r.parada.id, r.naRua]; };
  // a Rua Z não tem parada desta linha, mas uma parada de outra linha mostra que ela chega perto de b
  (x.paradas as any).z = q('z', 'Rua Z, 5', -29.0011);
  expect(paradaPertoDe(x, s, { lat: -29.05, lng: -51, nome: 'Rua Z' })!.metros).toBeLessThan(20);
  // c fica no próprio lugar, mas só 1 das 3 saídas passa nela
  expect(paradaPertoDe(x, s, { lat: -29, lng: -51, nome: 'Centro' })!.rara).toEqual({ parada: x.paradas.c, saidas: 1 });
  expect([em('Rua Sinimbu'), em('Rua Sinimbu, 900'), em('Rua Sinimbuzinho'), em('Centro')]).toEqual([['a', true], ['b', false], ['b', false], ['b', false]]);
});
