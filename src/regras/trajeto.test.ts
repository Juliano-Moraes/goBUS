import { expect, test } from 'vitest';
import { decodificar, recorte, type Coord } from './trajeto.ts';
test('decodifica o exemplo oficial do Google', () => expect(decodificar('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]));
test('recorta entre as paradas; sem desenho, liga as paradas', () => {
  const l: Coord[] = [0, 1, 2, 3, 4].map((x) => [x / 100, 0]), q = (x: number) => ({ lat: 0, lng: x / 100 });
  expect(recorte(l, q(1), q(3), [])).toEqual([[0.01, 0], [0.02, 0], [0.03, 0]]);
  expect(recorte([], q(1), q(3), [q(1), q(3)])).toEqual([[0.01, 0], [0.03, 0]]);
});
