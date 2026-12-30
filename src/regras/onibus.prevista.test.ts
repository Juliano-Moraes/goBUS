import { expect, test } from 'vitest';
import type { Viagem } from '../dados/tipos.ts';
import { posicaoPrevista } from './onibus.ts';
test('posição pela tabela anda pelo trajeto entre as paradas', () => {
  const v = { paradas: [['a', 0, 'centro'], ['b', 100, 'centro'], ['c', 200, 'centro']] } as unknown as Viagem, ps = { a: { lat: 0, lng: 0 }, b: { lat: 0, lng: 0.02 }, c: { lat: 0.02, lng: 0.02 } };
  const em = (t: number) => { const r = posicaoPrevista(v, ps, [[0, 0], [0.01, 0], [0.02, 0], [0.02, 0.02]], t); return r && [r.lng, r.lat].map((x) => Math.round(x * 1e4) / 1e4); };
  expect([em(0), em(50), em(150), em(-1), em(200)]).toEqual([[0, 0], [0.01, 0], [0.02, 0.01], null, null]);
});
