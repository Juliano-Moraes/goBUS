import { expect, test } from 'vitest';
import type { Viagem } from '../dados/tipos.ts';
import { ateMim, lerVeiculos, partidaDoOnibus, rodando } from './onibus.ts';
const v = { paradas: [['a', 0, 'centro'], ['b', 300, 'centro'], ['c', 600, 'centro'], ['a', 1200, 'centro']] } as unknown as Viagem, em = (s: string) => new Date(`2026-12-28T${s}:00-03:00`), h = (a: number, m = 0) => a * 3600 + m * 60;
test('lê a posição e ignora o que vier quebrado', () => {
  expect(lerVeiculos([{ vehicleId: '813', positionTime: '12:44:00', lat: -29.1, lng: -51.1, startTime: '12:36', delay: 96, seq: 5 }, { vehicleId: '1' }, null])).toEqual([{ onibus: '813', lat: -29.1, lng: -51.1, saida: 45360, proxima: 4, atraso: 96, em: 45840 }]);
  expect(lerVeiculos({ erro: 1 })).toEqual([]);
});
test('rodando: da saída ao fim, com 12 min de atraso', () => {
  expect(['11:59', '12:00', '12:20', '12:31', '12:33'].map((x) => rodando(v, h(12), em(x)))).toEqual([false, true, true, true, false]);
});
test('rodando depois da meia-noite', () => { expect(rodando(v, h(23, 50), em('00:05'))).toBe(true); expect(rodando(v, h(0, 10), em('23:55'))).toBe(false); });
test('paradas até mim; circular passa de novo; já passou', () => {
  expect(ateMim(v, 1, 'c')).toEqual([1, 2]); expect(ateMim(v, 1, 'a')).toEqual([1, 2, 3]); expect(ateMim(v, 2, 'b')).toBeNull();
});
test('o ônibus começou a viagem: só vale o GPS, nunca a tabela sozinha', () => {
  expect(partidaDoOnibus(null, 5, -600)).toBe('cedo');
  expect(partidaDoOnibus(0, 5, 60)).toBe('cedo'); // aparece no mapa, mas ainda no ponto inicial
  expect(partidaDoOnibus(null, 5, 200)).toBe('atrasado');
  expect(partidaDoOnibus(1, 5, 30)).toBe('saiu');
  expect(partidaDoOnibus(5, 5, 900)).toBe('saiu');
  expect(partidaDoOnibus(6, 5, 900)).toBe('passou');
  expect(partidaDoOnibus(1, 0, 60)).toBe('passou'); // embarque no ponto inicial: se saiu, já passou por ela
});
