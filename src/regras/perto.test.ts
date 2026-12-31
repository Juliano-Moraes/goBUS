import { expect, test } from 'vitest';
import { aPe, distancia, minutosAte, paradasPerto, situacao } from './perto.ts';
const eu = { lat: -29.168, lng: -51.1794 };
const par = (id: string, m: number) => ({ id, nome: id, lat: eu.lat + m / 111_195, lng: eu.lng });
test('distância em metros', () => {
  expect(distancia(eu, par('a', 300))).toBeCloseTo(300, 0);
  expect(distancia(eu, { lat: eu.lat, lng: eu.lng + 0.001 })).toBeCloseTo(97.1, 0);
});
test('a pé: 300 m viram 390 m e 6 min; nunca zero minuto', () => {
  expect(aPe(300)).toEqual({ metros: 390, minutos: 6 });
  expect(aPe(0).minutos).toBe(1);
});
test('dá tempo, corra, não dá tempo', () => expect([situacao(5, 6), situacao(6, 6), situacao(7, 6), situacao(8, 6)]).toEqual(['nao', 'corra', 'corra', 'da']));
test('minutos nunca negativos', () => expect(minutosAte(new Date(0), new Date(9e5))).toBe(0));
test('só paradas do raio, em ordem, no máximo 5, pulando as sem ônibus', () => {
  const ps = [350, 10, 290, 50, 100, 150, 200].map((m) => par('p' + m, m));
  expect(paradasPerto(ps, eu, (i) => i !== 'p50', 300)).toMatchObject({ longe: false, lista: ['p10', 'p100', 'p150', 'p200', 'p290'].map((id) => ({ parada: { id } })) });
  expect(paradasPerto(ps.slice(0, 2), eu, () => true, 300).lista).toHaveLength(1);
});
test('o raio do app é de 500 m', () => {
  expect(paradasPerto([490, 510].map((m) => par('p' + m, m)), eu, () => true)).toMatchObject({ longe: false, lista: [{ parada: { id: 'p490' } }] });
});
test('nenhuma no raio: as 3 mais próximas, marcadas como longe', () => {
  const r = paradasPerto([900, 400, 700, 500, 200].map((m) => par('p' + m, m)), eu, (i) => i !== 'p200', 300);
  expect([r.longe, r.lista.map((x) => x.parada.id)]).toEqual([true, ['p400', 'p500', 'p700']]);
  expect(paradasPerto([], eu, () => true)).toEqual({ lista: [], longe: false });
});
