import { expect, test } from 'vitest';
import { avisoDevido, avisosDaViagem, caducou, vencido } from './lembrete.ts';
const S = 1_000_000, a = (min: number) => S - min * 60;
test('avisa 15 min antes, 5 min antes e na hora, uma vez cada', () => {
  expect(avisoDevido(S, a(16), null)).toBeNull();
  expect(avisoDevido(S, a(15), null)).toBe(15);
  expect(avisoDevido(S, a(14), 15)).toBeNull();
  expect(avisoDevido(S, a(5), 15)).toBe(5);
  expect(avisoDevido(S, a(4), 5)).toBeNull();
  expect(avisoDevido(S, a(0), 5)).toBe(0);
  expect(avisoDevido(S, a(-3), 0)).toBeNull();
});
test('app ficou fechado: dá só o aviso mais recente', () => expect(avisoDevido(S, a(3), null)).toBe(5));
test('programou faltando 10 min: o de 15 já conta como dado, o próximo é o de 5', () => {
  const ja = vencido(S, a(10));
  expect(ja).toBe(15);
  expect(avisoDevido(S, a(9), ja)).toBeNull();
  expect(avisoDevido(S, a(5), ja)).toBe(5);
});
test('caduca meia hora depois', () => { expect(caducou(S, a(-29))).toBe(false); expect(caducou(S, a(-31))).toBe(true); });
test('avisos para o relógio do celular: só os que ainda não passaram', () => {
  expect(avisosDaViagem(S, 'Jaconi', a(20)).map((x) => [x.min, x.em])).toEqual([[15, a(15)], [5, a(5)], [0, S]]);
  expect(avisosDaViagem(S, 'Jaconi', a(10)).map((x) => x.min)).toEqual([5, 0]);
  expect(avisosDaViagem(S, 'Jaconi', a(20))[0]!.titulo).toBe('Sua viagem começa em 15 minutos');
});
