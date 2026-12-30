import { expect, test } from 'vitest';
import type { Pacote } from '../dados/tipos.ts';
import { linhasPorParada, procurar } from './busca.ts';
const linhas = ['L02 Salgado Filho / Ana Rech', 'L25 Galópolis', 'AL22 Jardim da Lagoa', 'L121 Século XX'];
const acha = (t: string, x = linhas) => procurar(t, x, (s) => s);
test('linha por código, número ou nome, sem acento', () => {
  for (const t of ['l25', 'L25', '25', 'galopolis', 'Galó']) expect(acha(t)[0]).toBe('L25 Galópolis');
  expect(acha('2')[0]).toBe('L02 Salgado Filho / Ana Rech');
  expect(acha('xyz')).toEqual([]);
});
test('parada por rua e número em qualquer ordem', () => {
  expect(acha('347 bom pastor', ['Avenida Bom Pastor, 34', 'Avenida Bom Pastor, 347'])).toEqual(['Avenida Bom Pastor, 347']);
});
test('parada só aparece no dia em que o ônibus passa', () => {
  const v = (id: string, paradas: string[]): any => ({ id, linhaId: 'l', paradas: paradas.map((x) => [x, 0, 'centro']) });
  const d = (...x: number[]) => [0, 1, 2, 3, 4, 5, 6].map((i) => x.includes(i));
  const p = { coletadoEm: '2026-12-28', linhas: [{ id: 'l', codigo: 'L25', nome: '' }], viagens: { u: v('u', ['a']), f: v('f', ['a', 'b']) },
    partidas: [{ viagemId: 'u', saida: 0, dias: d(1, 2, 3, 4, 5), tabela: 'Dias úteis' }, { viagemId: 'f', saida: 0, dias: d(0), tabela: 'Domingo' }] } as unknown as Pacote;
  const em = (t: any) => [...linhasPorParada(p, t).keys()];
  expect([em('util'), em('sabado'), em('domingo'), em('feriado')]).toEqual([['a'], [], ['a', 'b'], ['a', 'b']]);
});
